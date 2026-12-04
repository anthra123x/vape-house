<?php

namespace App\Domains\Shared\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class VercelEdgeCachePurger
{
    /** @var array<string, bool> */
    private static array $pendingTags = [];

    /**
     * @param  array<int, string>  $domains
     */
    public static function invalidateDomains(array $domains): void
    {
        if (! self::isConfigured()) {
            return;
        }

        $tags = self::tagsForDomains($domains);
        if ($tags === []) {
            return;
        }

        $freshTags = [];
        foreach ($tags as $tag) {
            if (! isset(self::$pendingTags[$tag])) {
                self::$pendingTags[$tag] = true;
                $freshTags[] = $tag;
            }
        }

        if ($freshTags === []) {
            return;
        }

        if (DB::transactionLevel() > 0) {
            DB::afterCommit(static function () use ($freshTags): void {
                self::dispatchInvalidation($freshTags);
            });

            return;
        }

        self::dispatchInvalidation($freshTags);
    }

    public static function flushMemory(): void
    {
        self::$pendingTags = [];
    }

    /**
     * @param  array<int, string>  $domains
     * @return array<int, string>
     */
    public static function tagsForDomains(array $domains): array
    {
        $tags = [];

        foreach ($domains as $domain) {
            match ($domain) {
                'catalog', 'catalog_meta' => array_push(
                    $tags,
                    'storefront:home',
                    'storefront:catalog',
                    'storefront:product',
                    'storefront:sitemap',
                ),
                'promotions', 'shipping', 'home' => $tags[] = 'storefront:home',
                default => null,
            };
        }

        return array_values(array_unique($tags));
    }

    private static function isConfigured(): bool
    {
        return (bool) config('services.vercel.edge_purge_enabled', false)
            && is_string(config('services.vercel.token'))
            && trim((string) config('services.vercel.token')) !== ''
            && is_string(config('services.vercel.project_id'))
            && trim((string) config('services.vercel.project_id')) !== '';
    }

    /**
     * @param  array<int, string>  $tags
     */
    private static function dispatchInvalidation(array $tags): void
    {
        $token = trim((string) config('services.vercel.token'));
        $projectId = trim((string) config('services.vercel.project_id'));
        $teamId = trim((string) config('services.vercel.team_id', ''));

        $query = array_filter([
            'projectIdOrName' => $projectId,
            'teamId' => $teamId !== '' ? $teamId : null,
        ]);

        try {
            $response = Http::connectTimeout(1.0)
                ->timeout(2.5)
                ->withToken($token)
                ->acceptJson()
                ->post('https://api.vercel.com/v1/edge-cache/invalidate-by-tags?'.http_build_query($query), [
                    'tags' => array_values($tags),
                ]);

            if (! $response->successful()) {
                Log::warning('Vercel edge cache invalidation returned non-2xx status', [
                    'status' => $response->status(),
                    'tags' => $tags,
                ]);
            }
        } catch (Throwable $e) {
            Log::warning('Vercel edge cache invalidation failed', [
                'tags' => $tags,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
