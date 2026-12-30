// A small, static isometric illustration. Rows run from the back of the
// platform to the front. Empty lots leave streets between the districts.
const blocks = [
  "0120b201210",
  "0220b310120",
  "12000100a10",
  "03301200c20",
  "0b002320010",
  "12021a21201",
  "01300300220",
  "02100230b10",
  "11a12020000",
  "0211001c020",
  "00102201010",
];

const colors = ["#9675ff", "#55dafa", "#6f8afa", "#d687ff"];
const towers = blocks
  .flatMap((row, j) =>
    Array.from(row, (type, i) => ({
      type,
      i,
      j,
      x: 400 + (i - j) * 30,
      y: 258 + (i + j) * 15,
    })),
  )
  .filter((lot) => lot.type !== "0")
  .sort((a, b) => a.y - b.y);

function tower(
  x: number,
  y: number,
  height: number,
  width: number,
  color: string,
) {
  const roof = `M0 ${-width / 2}l${width} ${width / 2} -${width} ${width / 2} -${width} ${-width / 2}Z`;
  return (
    <g transform={`translate(${x} ${y})`} color={color}>
      {[-1, 1].map((side) => (
        <g
          key={side}
          transform={`translate(0 ${width / 2}) scale(${side} 1) skewY(-26.565)`}
        >
          <rect y={-height} width={width} height={height} fill="currentColor" />
          <rect
            y={-height}
            width={width}
            height={height}
            fill={side === 1 ? "url(#shade)" : "url(#light)"}
          />
          <rect
            x="2"
            y={-height + 4}
            width={width - 4}
            height={height - 6}
            fill="url(#windows)"
            opacity={side === 1 ? 0.64 : 0.95}
          />
          <path
            d={`M0 0V${-height}h${width}v${height}`}
            stroke="currentColor"
            fill="none"
            opacity=".48"
          />
          {height > 90 && (
            <path
              d={`M0 ${6 - height}h${width}m0 5H0 M2 0V${-height}`}
              stroke="currentColor"
              strokeWidth="2"
            />
          )}
        </g>
      ))}
      <g transform={`translate(0 -${height})`}>
        <path d={roof} fill="currentColor" stroke="white" strokeOpacity=".55" />
        <path
          d={roof}
          transform="scale(.76)"
          fill="#181038"
          fillOpacity=".55"
          stroke="white"
          strokeOpacity=".5"
        />
        <path d={roof} transform="scale(.42)" fill="currentColor" />
      </g>
    </g>
  );
}

const landmarks = [
  {
    x: 220,
    y: 408,
    height: 138,
    color: "#66e5ff",
    label: "M220 270v-32l-30-22v-22",
  },
  { x: 400, y: 408, height: 248, color: "#b08aff", label: "M400 160V74" },
  {
    x: 580,
    y: 408,
    height: 130,
    color: "#e297ff",
    label: "M580 278v-32l30-22v-26",
  },
];

// Reuse the artwork across updates to the HTML disclosure buttons.
export const city = (
  <svg viewBox="0 0 800 680" aria-hidden="true">
    <defs>
      <linearGradient id="light" x2="0" y2="100%">
        <stop stopColor="#171138" stopOpacity=".35" />
        <stop offset="1" stopColor="#171232" stopOpacity=".96" />
      </linearGradient>
      <linearGradient id="shade" x2="0" y2="100%">
        <stop stopColor="#100e29" stopOpacity=".76" />
        <stop offset="1" stopColor="#090a1c" stopOpacity=".99" />
      </linearGradient>
      <pattern
        id="windows"
        width="18"
        height="30"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M1 3h3m3 0h3m3 0h3 M1 9h3m9 0h3 M1 15h3m3 0h3 M7 21h3m3 0h3 M1 27h3m9 0h3"
          stroke="#dbdbff"
          strokeWidth="2"
          opacity=".62"
        />
        <path d="M7 9h3M1 21h3" stroke="#fff1ce" strokeWidth="2" />
      </pattern>
      <pattern
        id="streets"
        width="60"
        height="30"
        patternUnits="userSpaceOnUse"
        y="3"
      >
        <path
          d="M0 15 30 0 60 15 30 30Z"
          stroke="#8974fa"
          strokeOpacity=".48"
          fill="none"
        />
      </pattern>
      <radialGradient id="halo">
        <stop stopColor="white" />
        <stop offset=".22" stopColor="#bb94ff" stopOpacity=".75" />
        <stop offset="1" stopColor="#8147ff" stopOpacity="0" />
      </radialGradient>
      <path id="lot" d="m400 231 354 177-354 177L46 408Z" />
      <path id="links" d="M220 270 Q264 100 400 160 Q530 126 580 278" />
    </defs>
    {Array.from({ length: 48 }, (_, i) => (
      <circle
        key={i}
        cx={50 + ((i * 117) % 704)}
        cy={58 + ((i * i * 31) % 340)}
        r={i % 3 === 0 ? 1.6 : 0.9}
        fill="#baa5ff"
        opacity={0.26 + (i % 5) * 0.12}
      />
    ))}
    <rect fill="url(#streets)" width="800" height="440" y="231" opacity=".24" />
    <use href="#lot" y="25" fill="#291c62" stroke="#865afa" />
    <use href="#lot" y="20" fill="#14102d" stroke="#512bad" strokeWidth="2" />
    <use href="#lot" y="10" fill="#21194b" stroke="#b1a0ff" strokeWidth="2" />
    <use href="#lot" fill="#171332" stroke="#8f75ff" strokeWidth="2" />
    <use href="#lot" fill="url(#streets)" />
    <path
      d="M158 453l300-150m-90-45 300 150-240 120-300-150m90-45 330 165"
      fill="none"
      stroke="#ab93ff"
      strokeWidth="2"
      opacity=".6"
    />
    {towers.map(({ i, j, x, y, type }) => {
      const landmark = landmarks.find((mark) => mark.x === x && mark.y === y);
      const height =
        landmark?.height ??
        (type === "b"
          ? 110
          : type === "c"
            ? 74
            : Number(type) * 22 + ((i * 9 + j * 13) % 23));
      const color = landmark?.color ?? colors[(i * 3 + j * 5) % 7] ?? "#9675ff";
      return (
        <g key={i + "-" + j}>
          {tower(x, y, height, landmark ? 31 : 19 + ((i + j * 3) % 8), color)}
          {!landmark && height >= 90 && tower(x, y - height, 12, 14, color)}
        </g>
      );
    })}
    <use
      href="#links"
      fill="none"
      stroke="#9e72ff"
      strokeWidth="8"
      opacity=".22"
    />
    <use
      href="#links"
      fill="none"
      stroke="#cabfff"
      strokeWidth="2"
      strokeDasharray="6 5"
    />
    {landmarks.map(({ x, y, height, color, label }) => (
      <g key={x}>
        <path d={label} fill="none" stroke={color} strokeWidth="1.8" />
        <circle cx={x} cy={y - height} r="32" fill="url(#halo)" />
        <circle
          cx={x}
          cy={y - height}
          r="6"
          fill="white"
          stroke={color}
          strokeWidth="3"
        />
      </g>
    ))}
  </svg>
);
