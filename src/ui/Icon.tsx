const paths = {
  down: "m6 9 6 6 6-6",
  check: "m4 12 5 5L20 6",
  close: "M6 6l12 12M18 6 6 18",
  reload: "M3 9V4m0 5h5M3 9a9 9 0 0 1 17-1M21 15v5m0-5h-5m5 0a9 9 0 0 1-17 1",
  book: "M12 6C9 4 6 4 2 5v14q5-2 10 1 5-3 10-1V5c-4-1-7-1-10 1v14",
  play: "M6 4q0-1 1-.5l13 8q.8.5 0 1l-13 8q-1 .5-1-.5z",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  connections:
    "M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 8v8m12-8q0 5-6 5t-6 3",
  shield: "m12 2 9 4c0 8-2 12-9 16C5 18 3 14 3 6zM8 12l3 3 5-6",
  cube: "m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5M12 12v10",
  list: "M4 5h1M4 12h1M4 19h1M9 5h12M9 12h12M9 19h12",
  out: "M6 18 18 6M6 6h12v12",
  github:
    "M9 22v-3c0-1 .2-1.5.6-2-3.6-.4-7-1.8-7-7 0-1.5.5-2.9 1.6-4-.2-1-.3-2 .2-3.8 1.8.2 3 1 4.1 1.7a14 14 0 0 1 7 0c1.1-.7 2.3-1.5 4.1-1.7.5 1.8.4 2.8.2 3.8 1.1 1.1 1.6 2.5 1.6 4 0 5.2-3.4 6.6-7 7 .4.5.6 1 .6 2v3M9 20c-5 1-4-3-7-3",
  closer: "M12 5v14M5 12h14",
  farther: "M5 12h14",
  rotate: "M6 9c-6 2-5 8 6 8 12 0 13-8 1-8M10 14l3 3-3 3M12 4v8",
  reset: "M3 9V4m0 5h5M3 9a9 9 0 1 1 .5 7",
  drag: "M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM5 11h14M12 2v9M9 6v1",
  pan: "M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM5 11h14M12 2v9M15 6v1",
  scroll: "M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
