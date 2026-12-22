// Draw the light in normalized coordinates so its arc survives wide crops.
function sky(arc:string, transform='', horizon=0){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">
    <linearGradient id="blue" x1="35%" y1="0%" x2="64%" y2="100%">
      <stop stop-color="#0d4269"/>
      <stop offset=".24" stop-color="#73b0d5"/>
      <stop offset=".43" stop-color="#c4e0ea"/>
      <stop offset=".57" stop-color="#80bce2"/>
      <stop offset=".8" stop-color="#164f7c"/>
      <stop offset="1" stop-color="#053854"/>
    </linearGradient>
    <radialGradient id="mist" cx="104%" cy="5%" r="86%">
      <stop stop-color="#cce9ed"/>
      <stop offset=".45" stop-color="#9cd4f0" stop-opacity=".9"/>
      <stop offset="1" stop-color="#86c5ef" stop-opacity="0"/>
    </radialGradient>
    <filter id="haze" x="-50%" y="-100%" width="200%" height="300%" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="6"/>
    </filter>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="1.8 1" numOctaves="2"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <g transform="${transform}">
      <rect y="-12" width="100" height="124" fill="url(#blue)" transform="translate(0 ${horizon})"/>
      <rect width="100" height="100" fill="url(#mist)"/>
      <path d="${arc}" fill="#f7f4e8" opacity=".94" filter="url(#haze)"/>
    </g>
    <rect width="100" height="100" filter="url(#grain)" opacity=".11"/>
  </svg>`
  return 'data:image/svg+xml,'+encodeURIComponent(svg)
}

const mirror='translate(100 0) scale(-1 1)'
const inverted='rotate(180 50 50)'
const sweep='M-15 -16 C26 29 47 90 115 -14 L115 22 C54 108 28 67 -15 24Z'
const ribbon='M-10 6 C20 65 73 74 110 -18 L110 8 C82 92 23 83 -10 28Z'

export const daylight=sky(sweep)
export const dusk=sky(ribbon,mirror,-10)
export const banner=sky(sweep,inverted,10)
export const cover=sky('M-12 16 Q60 114 110 -10 L110 16 Q60 120 -12 46Z',mirror)
export const tide=sky(ribbon)
export const drift=sky('M-14 52 Q65 50 110 -18 L110 14 Q65 70 -14 68Z',inverted,-12)
