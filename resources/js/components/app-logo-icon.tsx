import { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg {...props} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
            <polygon
                fill="#C8DF2D"
                points="4.0,12.0 11.0,7.5 22.0,9.0 34.5,5.5 47.0,8.0 58.0,6.5 61.5,13.0 59.0,24.5 62.0,36.5 58.5,49.5 55.5,57.0 44.5,59.0 31.5,56.0 18.0,59.5 6.0,55.5 2.5,44.5 5.5,31.0 2.0,19.0"
            />
            <polygon fill="#C8DF2D" opacity="0.82" points="59.5,4.5 63,6 60.5,10.5" />
            <polygon fill="#C8DF2D" opacity="0.82" points="1,54 5,53 3.5,58.5" />
            <polygon fill="#0D0D0C" points="9.0,13.5 20.0,13.5 26.5,39.5 33.0,13.5 44.0,13.5 32.0,51.5 21.0,51.5" />
            <g stroke="#0D0D0C" strokeWidth="3.6" strokeLinecap="round">
                <line x1="50.0" y1="12.5" x2="50.0" y2="28.5" />
                <line x1="43.0" y1="16.5" x2="57.0" y2="24.5" />
                <line x1="57.0" y1="16.5" x2="43.0" y2="24.5" />
            </g>
        </svg>
    );
}
