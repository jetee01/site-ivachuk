// Ilustração vetorial determinística para SSR e hidratação.
export default function Landscape() {
  const rand = (i) => ((i * 7919 + 79) ** 2 % 104729) / 104729;
  return (
    <svg
      className="land"
      viewBox="0 0 900 300"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="sky" cx=".7" cy=".6" r=".64">
          <stop stopColor="#ffaccf" />
          <stop offset=".27" stopColor="#af69fa" />
          <stop offset=".67" stopColor="#5523b0" />
          <stop offset="1" stopColor="#201334" />
        </radialGradient>
        <linearGradient id="mist">
          <stop stopColor="#191328" />
          <stop offset=".35" stopColor="#191328" stopOpacity=".98" />
          <stop offset=".58" stopColor="#191328" stopOpacity="0" />
          <stop offset=".72" stopColor="#191328" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="moon" x2="0" y2="1">
          <stop stopColor="#fffef4" />
          <stop offset="1" stopColor="#ffb2e3" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0 -5 -1 -3 -5 -8 -5 -4 -10 -7 -10 -3 -16 -5 -16 -2 -22 -3 -22 0 -33 3 -22 2 -22 5 -16 3 -16 7 -10 4 -10 8 -5 3 -5 5 -1Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0H900V300H0z" />
      {Array.from({ length: 96 }, (_, i) => (
        <circle
          key={i}
          cx={rand(i) * 900}
          cy={rand(i + 113) * 150}
          r={i % 8 === 0 ? 1.5 : 0.7}
          fill="#fff"
          opacity={0.25 + rand(i + 207) * 0.75}
        />
      ))}
      <g fill="none" stroke="#ffd7ef" opacity=".45">
        <path d="m415 93 100-47m241 55 72-33m-298 59 33-15" />
        <circle cx="635" cy="126" r="96" opacity=".35" />
        <circle cx="635" cy="126" r="115" opacity=".2" />
      </g>
      <circle cx="635" cy="126" r="72" fill="url(#moon)" />
      <path
        d="M402 150 595 138 532 148 640 150 512 158ZM678 116 795 104 904 108Z"
        fill="#ffcdfa"
        opacity=".55"
      />
      <path
        fill="#9650d1"
        d="M0 220 385 130 441 148 488 131 533 165 557 159 615 193 677 147 697 163 742 137 780 176 842 113 900 157V300H0Z"
      />
      <path
        fill="#6133a9"
        d="M0 220 340 161 408 115 462 164 483 157 551 204 607 217 701 179 785 102 815 134 890 75 900 99V300H0Z"
      />
      <path
        fill="#ad73e7"
        d="m785 102-31 53 34-24 7 4 20-1zm-377 13 15 28-4-4 43 25z"
      />
      <path
        fill="#402081"
        d="M0 100 322 124 468 208 568 237 664 240 801 164 900 146V300H0z"
      />
      <path fill="#ae73f7" d="M378 235H879V300H362Z" />
      {[...Array(28)].map((_, i) => (
        <rect
          key={i}
          x={470 + rand(i) * 194}
          y={237 + i * 2.2}
          width={rand(i + 31) * 143}
          height="1.6"
          fill="#ffe5ee"
          opacity=".7"
        />
      ))}
      {[0, 1].map((k) => (
        <g key={k} fill={k ? "#120d29" : "#2b175e"}>
          {Array.from({ length: 130 }, (_, i) => {
            let x = 225 + i * 5.4,
              dist = Math.abs(x - 620),
              y = 251 + 62 * k - dist * (0.31 + 0.13 * k) + rand(i) * 8;
            return (
              <g key={i} transform={"translate(" + x + " " + y + ")"}>
                <rect width="7" height="280" />
                <use
                  href="#pine"
                  transform={
                    "scale(" +
                    (0.3 + (rand(i + 23) * (1 + k) * dist) / 150) +
                    ")"
                  }
                />
              </g>
            );
          })}
        </g>
      ))}

      <path d="M0 0H900V300H0z" fill="url(#mist)" />
    </svg>
  );
}
