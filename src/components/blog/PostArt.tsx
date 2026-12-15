import type { CSSProperties, ReactNode } from "react";

import { barPath, Label } from "@/components/article/ArtParts";
import type { PostArtName } from "@/data/posts";
import { cn } from "@/lib/cn";

/** Staggers a growing shape behind the ones before it. */
function delay(index: number) {
  return { animationDelay: `${index * 0.1}s` };
}

const TRAVEL_START = 8;

const TRAVEL_STOP = 18;

function Travel({ d, length, full = false }: { d: string; length: number; full?: boolean }) {
  const travel = {
    offsetPath: `path("${d}")`,
    "--travel-from": full ? "0%" : `${((TRAVEL_START / length) * 100).toFixed(2)}%`,
    "--travel-to": full ? "100%" : `${((1 - TRAVEL_STOP / length) * 100).toFixed(2)}%`,
  } as CSSProperties;

  return (
    <circle data-travel="" r={4} fill="currentColor" stroke="none" opacity={0} style={travel} />
  );
}

/** Dashed connector with a dot that runs along it while the card is hovered or focused. */
function Flow({ d, dashes }: { d: string; dashes: number }) {
  const length = dashes * 10 - 5;

  return (
    <>
      <path d={d} strokeDasharray="5 5" pathLength={length} />
      <Travel d={d} length={length} />
    </>
  );
}

type Point = { x: number; y: number };

function Head({ x, y, angle = 0 }: Point & { angle?: number }) {
  return (
    <path
      d={`M${x} ${y} L${x - 10} ${y - 6} L${x - 10} ${y + 6} Z`}
      fill="currentColor"
      strokeWidth={1.5}
      {...(angle !== 0 && { transform: `rotate(${angle} ${x} ${y})` })}
    />
  );
}

type ArrowProps = {
  d: string;
  length: number;
  from: Point;
  tip: Point;
  angle?: number;
  twoWay?: boolean;
};

function Arrow({ d, length, from, tip, angle = 0, twoWay = false }: ArrowProps) {
  return (
    <>
      <path d={d} opacity={0.6} />
      <Travel d={d} length={length} full />
      {twoWay ? (
        <Head x={from.x} y={from.y} angle={angle + 180} />
      ) : (
        <circle cx={from.x} cy={from.y} r={3.5} fill="currentColor" stroke="none" />
      )}
      <Head x={tip.x} y={tip.y} angle={angle} />
    </>
  );
}

const SURFACE = "fill-(--cover-bg)";

type PanelProps = {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  solid?: boolean;
  dashed?: boolean;
};

function Panel({ x, y, w, h, r = 10, solid = false, dashed = false }: PanelProps) {
  return (
    <>
      {!dashed && (
        <rect
          x={x + 6}
          y={y + 6}
          width={w}
          height={h}
          rx={r}
          fill="currentColor"
          stroke="none"
          opacity={0.14}
        />
      )}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={r}
        className={SURFACE}
        {...(solid ? { stroke: "none" } : dashed && { strokeDasharray: "5 5" })}
      />
      {solid && (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={r}
          fill="currentColor"
          stroke="none"
          opacity={0.85}
        />
      )}
    </>
  );
}

function sparkle(cx: number, cy: number, s: number) {
  return `M${cx} ${cy - s} Q${cx} ${cy} ${cx + s} ${cy} Q${cx} ${cy} ${cx} ${cy + s} Q${cx} ${cy} ${cx - s} ${cy} Q${cx} ${cy} ${cx} ${cy - s} Z`;
}

const CELLS = [
  { y: 52, name: "Cell A", failed: false, load: 54, d: "M172 162 C236 162 236 88 300 88" },
  { y: 140, name: "Cell B", failed: true, load: 0, d: "M172 180 C236 180 236 176 300 176" },
  { y: 228, name: "Cell C", failed: false, load: 38, d: "M172 198 C236 198 236 264 300 264" },
];

const ROUTES = ["A", "B", "C"];

function CellStack({ x, y }: { x: number; y: number }) {
  const cy = y + 36;
  const app = x + 150;
  const queue = x + 196;
  const db = x + 242;
  return (
    <>
      <rect x={app - 11} y={cy - 9} width={22} height={18} rx={3} />
      <path d={`M${app - 6} ${cy - 3} H${app + 6} M${app - 6} ${cy + 3} H${app + 2}`} />
      {[0, 1, 2].map((slot) => (
        <rect
          key={slot}
          x={queue - 11 + slot * 9}
          y={cy - 6}
          width={5}
          height={12}
          rx={1.5}
          {...(slot === 2 && { fill: "currentColor" })}
        />
      ))}
      <ellipse cx={db} cy={cy - 7} rx={10} ry={4} />
      <path d={`M${db - 10} ${cy - 7} V${cy + 7} A10 4 0 0 0 ${db + 10} ${cy + 7} V${cy - 7}`} />
    </>
  );
}

function Cells() {
  return (
    <>
      <Panel x={52} y={128} w={120} h={104} />
      <Label x={68} y={154} size={10}>
        Router
      </Label>
      {ROUTES.map((cell, i) => (
        <g key={cell} opacity={i === 1 ? 0.4 : 1}>
          <path d={`M68 ${176 + i * 20} H120`} opacity={0.5} />
          <Label x={156} y={180 + i * 20} anchor="end" size={9}>
            {cell}
          </Label>
        </g>
      ))}
      {CELLS.map(({ y, name, failed, load, d }, i) => (
        <g key={name}>
          <g opacity={failed ? 0.45 : 1}>
            <Flow d={d} dashes={failed ? 13 : 16} />
            <Panel x={300} y={y} w={280} h={72} dashed={failed} />
            <Label x={316} y={y + 30} size={10}>
              {name}
            </Label>
            <rect
              x={316}
              y={y + 48}
              width={96}
              height={8}
              rx={4}
              fill="currentColor"
              stroke="none"
              opacity={0.2}
            />
            {!failed && (
              <rect
                data-grow="x"
                style={delay(i)}
                x={316}
                y={y + 48}
                width={load}
                height={8}
                rx={4}
                fill="currentColor"
                stroke="none"
                opacity={0.85}
              />
            )}
            <CellStack x={300} y={y} />
          </g>
          {failed ? (
            <>
              <circle cx={564} cy={y + 16} r={9} className={SURFACE} />
              <path d={`M560 ${y + 12} l8 8 M568 ${y + 12} l-8 8`} />
            </>
          ) : (
            <circle cx={564} cy={y + 16} r={4} fill="currentColor" stroke="none" />
          )}
        </g>
      ))}
      <Label x={440} y={334} anchor="middle" size={11}>
        One cell fails alone
      </Label>
    </>
  );
}

const STEPS = [
  { name: "Charge card", state: "done" },
  { name: "Reserve stock", state: "done" },
  { name: "Ship order", state: "retry" },
  { name: "Send email", state: "pending" },
] as const;

const EVENTS = [160, 120, 170, 140, 150, 110];

function Journal() {
  return (
    <>
      <Panel x={52} y={52} w={230} h={256} />
      <Label x={72} y={80} size={10}>
        Workflow
      </Label>
      {STEPS.map(({ name, state }, i) => {
        const y = 112 + i * 52;
        return (
          <g key={name}>
            {i < 3 && (
              <path
                d={`M84 ${y + 10} V${y + 42}`}
                {...(i === 2 && { strokeDasharray: "5 5" })}
                opacity={0.6}
              />
            )}
            {state === "done" && (
              <g data-grow="y" style={delay(i)}>
                <circle cx={84} cy={y} r={10} className={SURFACE} stroke="none" />
                <circle cx={84} cy={y} r={10} fill="currentColor" stroke="none" opacity={0.85} />
                <path d={`M80 ${y} l3 3 l5 -6`} className="stroke-(--cover-bg)" />
              </g>
            )}
            {state === "retry" && (
              <>
                <circle cx={84} cy={y} r={10} className={SURFACE} />
                <circle cx={84} cy={y} r={4} fill="currentColor" stroke="none" />
                <rect
                  data-grow="x"
                  x={194}
                  y={y - 9}
                  width={60}
                  height={18}
                  rx={9}
                  fill="currentColor"
                  stroke="none"
                  opacity={0.85}
                />
                <g className="text-(--cover-bg)">
                  <Label x={224} y={y + 3.5} anchor="middle" size={8}>
                    Retry
                  </Label>
                </g>
              </>
            )}
            {state === "pending" && (
              <circle cx={84} cy={y} r={10} className={SURFACE} strokeDasharray="4 4" />
            )}
            <g opacity={state === "pending" ? 0.5 : 1}>
              <Label x={106} y={y + 4} size={9}>
                {name}
              </Label>
            </g>
          </g>
        );
      })}
      <Panel x={362} y={52} w={226} h={256} />
      <Label x={378} y={80} size={10}>
        Event history
      </Label>
      <path d="M362 94 H588" opacity={0.4} />
      {EVENTS.map((w, k) => {
        const y = 118 + k * 26;
        return (
          <g key={y}>
            <rect
              x={378}
              y={y - 5}
              width={10}
              height={10}
              rx={2}
              fill="currentColor"
              stroke="none"
              opacity={0.85}
            />
            <path d={`M398 ${y} H${398 + w}`} opacity={0.55} />
          </g>
        );
      })}
      <rect x={378} y={269} width={10} height={10} rx={2} />
      <path d="M398 274 H508" strokeDasharray="5 5" opacity={0.55} />
      <Arrow d="M290 112 H348" length={58} from={{ x: 290, y: 112 }} tip={{ x: 357, y: 112 }} />
      <Label x={324} y={102} anchor="middle" size={8}>
        Record
      </Label>
      <Arrow
        d="M357 216 H297"
        length={60}
        from={{ x: 357, y: 216 }}
        tip={{ x: 288, y: 216 }}
        angle={180}
      />
      <Label x={324} y={206} anchor="middle" size={8}>
        Replay
      </Label>
    </>
  );
}

const LOAD = [
  34, 38, 44, 50, 60, 72, 88, 106, 124, 138, 148, 152, 146, 134, 116, 98, 82, 68, 58, 50, 42, 38,
];

const LOAD_BASE = 284;

const LOAD_CAPACITY = 96;

function Shedding() {
  return (
    <>
      <Panel x={52} y={44} w={536} h={272} />
      <Label x={76} y={76} size={11}>
        Load over time
      </Label>
      <rect x={430} y={67} width={10} height={10} rx={2} fill="currentColor" stroke="none" />
      <Label x={448} y={76} size={9}>
        Served
      </Label>
      <rect
        x={510}
        y={67}
        width={10}
        height={10}
        rx={2}
        fill="currentColor"
        stroke="none"
        opacity={0.3}
      />
      <Label x={528} y={76} size={9}>
        Shed
      </Label>
      <path d="M76 140 H564 M76 236 H564" opacity={0.12} />
      {LOAD.map((h, i) => {
        const x = 82 + i * 22;
        const over = h > LOAD_CAPACITY;
        return (
          <g key={x}>
            {over && (
              <path
                d={barPath({
                  x,
                  top: LOAD_BASE - h,
                  bottom: LOAD_BASE - LOAD_CAPACITY,
                  w: 14,
                  r: 4,
                })}
                fill="currentColor"
                stroke="none"
                opacity={0.3}
              />
            )}
            <path
              data-grow="y"
              style={delay(i / 2)}
              d={barPath({
                x,
                top: LOAD_BASE - Math.min(h, LOAD_CAPACITY),
                bottom: LOAD_BASE,
                w: 14,
                r: over ? 0 : 4,
              })}
              fill="currentColor"
              stroke="none"
              opacity={0.85}
            />
          </g>
        );
      })}
      <path d={`M76 ${LOAD_BASE} H564`} opacity={0.5} />
      <path d={`M76 ${LOAD_BASE - LOAD_CAPACITY} H564`} strokeDasharray="5 5" pathLength={245} />
      <Label x={564} y={LOAD_BASE - LOAD_CAPACITY - 10} anchor="end" size={9}>
        Capacity
      </Label>
      <path d="M236 128 V122 H426 V128" opacity={0.6} />
      <Label x={331} y={112} anchor="middle" size={9}>
        Shed
      </Label>
    </>
  );
}

const EXTENSIONS = [
  { x: 52, y: 70, name: "Queue", ext: "Skip locked", d: "M202 98 C236 98 232 150 262 150" },
  { x: 438, y: 70, name: "Search", ext: "tsvector", d: "M438 98 C404 98 408 150 378 150" },
  { x: 52, y: 234, name: "Vectors", ext: "pgvector", d: "M202 262 C236 262 232 210 262 210" },
  { x: 438, y: 234, name: "JSON", ext: "jsonb", d: "M438 262 C404 262 408 210 378 210" },
];

const CYLINDER = "M262 120 V236 A58 16 0 0 0 378 236 V120";

function ExtensionIcon({ index, cx, cy }: { index: number; cx: number; cy: number }) {
  if (index === 0) {
    return (
      <path
        d={`M${cx - 10} ${cy - 7} H${cx + 10} M${cx - 10} ${cy} H${cx + 6} M${cx - 10} ${cy + 7} H${cx + 2}`}
      />
    );
  }
  if (index === 1) {
    return (
      <>
        <circle cx={cx - 2} cy={cy - 2} r={7} />
        <path d={`M${cx + 2.9} ${cy + 2.9} L${cx + 9} ${cy + 9}`} />
      </>
    );
  }
  if (index === 2) {
    return (
      <>
        <path
          d={`M${cx - 8} ${cy + 7} L${cx - 3} ${cy - 7} L${cx + 8} ${cy - 3} L${cx + 5} ${cy + 8} Z M${cx - 3} ${cy - 7} L${cx + 5} ${cy + 8}`}
          opacity={0.6}
        />
        <g fill="currentColor" stroke="none">
          <circle cx={cx - 8} cy={cy + 7} r={3} />
          <circle cx={cx - 3} cy={cy - 7} r={3} />
          <circle cx={cx + 8} cy={cy - 3} r={3} />
          <circle cx={cx + 5} cy={cy + 8} r={3} />
        </g>
      </>
    );
  }
  return (
    <path
      d={`M${cx - 4} ${cy - 10} C${cx - 9} ${cy - 10} ${cx - 7} ${cy - 2} ${cx - 11} ${cy} C${cx - 7} ${cy + 2} ${cx - 9} ${cy + 10} ${cx - 4} ${cy + 10} M${cx + 4} ${cy - 10} C${cx + 9} ${cy - 10} ${cx + 7} ${cy - 2} ${cx + 11} ${cy} C${cx + 7} ${cy + 2} ${cx + 9} ${cy + 10} ${cx + 4} ${cy + 10}`}
    />
  );
}

function Postgres() {
  return (
    <>
      {EXTENSIONS.map(({ d }) => (
        <Flow key={d} d={d} dashes={8} />
      ))}
      <g transform="translate(6 6)" fill="currentColor" stroke="none" opacity={0.14}>
        <path d={CYLINDER} />
        <ellipse cx={320} cy={120} rx={58} ry={16} />
      </g>
      <path d={CYLINDER} className={SURFACE} />
      <path d="M262 158 A58 16 0 0 0 378 158 M262 197 A58 16 0 0 0 378 197" opacity={0.5} />
      <ellipse cx={320} cy={120} rx={58} ry={16} className={SURFACE} />
      <Label x={320} y={292} anchor="middle" size={12}>
        Postgres
      </Label>
      {EXTENSIONS.map(({ x, y, name, ext }, i) => (
        <g key={name}>
          <Panel x={x} y={y} w={150} h={56} solid={i === 0} />
          <g {...(i === 0 && { className: "text-(--cover-bg)" })}>
            <ExtensionIcon index={i} cx={x + 28} cy={y + 28} />
            <Label x={x + 52} y={y + 25} size={11}>
              {name}
            </Label>
            <g opacity={0.7}>
              <Label x={x + 52} y={y + 42} size={8}>
                {ext}
              </Label>
            </g>
          </g>
        </g>
      ))}
    </>
  );
}

const PHASES = [
  { x: 220, name: "Expand" },
  { x: 320, name: "Migrate" },
  { x: 420, name: "Contract" },
];

function Schema() {
  return (
    <g transform="translate(0 10)">
      <rect
        x={255}
        y={48}
        width={130}
        height={22}
        rx={11}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <g className="text-(--cover-bg)">
        <Label x={320} y={63} anchor="middle" size={9}>
          Zero downtime
        </Label>
      </g>
      <path d="M220 130 V124 H420 V130" opacity={0.6} />
      <Label x={320} y={114} anchor="middle" size={9}>
        Dual write
      </Label>
      <path
        d="M172 148 H420 C320 148 320 212 220 212 H172 Z"
        fill="currentColor"
        stroke="none"
        opacity={0.3}
      />
      <path
        data-grow="x"
        d="M220 212 C320 212 320 148 420 148 H468 V212 Z"
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <Panel x={52} y={136} w={120} h={88} r={12} />
      <Label x={68} y={176} size={12}>
        name
      </Label>
      <g opacity={0.7}>
        <Label x={68} y={196} size={8}>
          Old column
        </Label>
      </g>
      <Panel x={468} y={136} w={120} h={88} r={12} solid />
      <g className="text-(--cover-bg)">
        <Label x={484} y={176} size={11}>
          full_name
        </Label>
        <g opacity={0.8}>
          <Label x={484} y={196} size={8}>
            New column
          </Label>
        </g>
      </g>
      <path d="M172 262 H468" opacity={0.3} />
      {PHASES.map(({ x, name }, i) => (
        <g key={name}>
          <path d={`M${x} 222 V252`} strokeDasharray="4 4" opacity={0.4} />
          <g data-grow="y" style={delay(i)}>
            <circle cx={x} cy={262} r={5} fill="currentColor" stroke="none" />
          </g>
          <Label x={x} y={290} anchor="middle" size={10}>
            {name}
          </Label>
        </g>
      ))}
    </g>
  );
}

const RESULTS = [
  { y: 156, line: 92, score: 88 },
  { y: 198, line: 80, score: 76 },
  { y: 240, line: 70, score: 60 },
];

const ANSWER =
  "M442 86 H576 A12 12 0 0 1 588 98 V220 A12 12 0 0 1 576 232 H476 L450 256 V232 H442 A12 12 0 0 1 430 220 V98 A12 12 0 0 1 442 86 Z";

const CITATIONS = [
  { x: 560, y: 140, n: "1" },
  { x: 524, y: 166, n: "2" },
];

function Retrieval() {
  return (
    <>
      <rect x={58} y={110} width={128} height={168} rx={8} className={SURFACE} />
      <rect x={70} y={98} width={128} height={168} rx={8} className={SURFACE} />
      <rect x={82} y={86} width={128} height={168} rx={8} className={SURFACE} />
      <path d="M100 116 H190 M100 136 H178 M100 156 H186 M100 222 H170" opacity={0.6} />
      <rect
        data-grow="x"
        x={100}
        y={180}
        width={80}
        height={14}
        rx={7}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <Arrow d="M216 174 H233" length={17} from={{ x: 216, y: 174 }} tip={{ x: 242, y: 174 }} />
      <Panel x={246} y={86} w={150} h={176} />
      <circle cx={268} cy={110} r={6} />
      <path d="M272.2 114.2 L277 119" />
      <Label x={284} y={114} size={9}>
        Top-k
      </Label>
      <path d="M246 128 H396" opacity={0.4} />
      {RESULTS.map(({ y, line, score }, i) => (
        <g key={y}>
          <Label x={262} y={y} size={9}>
            {String(i + 1)}
          </Label>
          <path d={`M280 ${y - 6} H${280 + line}`} opacity={0.6} />
          <rect
            x={280}
            y={y + 2}
            width={96}
            height={5}
            rx={2.5}
            fill="currentColor"
            stroke="none"
            opacity={0.2}
          />
          <rect
            data-grow="x"
            style={delay(i)}
            x={280}
            y={y + 2}
            width={score}
            height={5}
            rx={2.5}
            fill="currentColor"
            stroke="none"
            opacity={0.85}
          />
        </g>
      ))}
      <Arrow d="M406 174 H418" length={12} from={{ x: 406, y: 174 }} tip={{ x: 427, y: 174 }} />
      <path
        d={ANSWER}
        transform="translate(6 6)"
        fill="currentColor"
        stroke="none"
        opacity={0.14}
      />
      <path d={ANSWER} className={SURFACE} />
      <path d={sparkle(454, 112, 6)} fill="currentColor" stroke="none" />
      <Label x={466} y={116} size={9}>
        Answer
      </Label>
      <path d="M448 140 H550 M448 166 H514 M448 192 H560 M448 212 H520" opacity={0.6} />
      {CITATIONS.map(({ x, y, n }) => (
        <g key={n}>
          <rect
            x={x - 8}
            y={y - 8}
            width={16}
            height={16}
            rx={4}
            fill="currentColor"
            stroke="none"
            opacity={0.85}
          />
          <g className="text-(--cover-bg)">
            <Label x={x} y={y + 3.5} anchor="middle" size={9}>
              {n}
            </Label>
          </g>
        </g>
      ))}
      <Label x={134} y={304} anchor="middle" size={12}>
        Sources
      </Label>
      <Label x={321} y={304} anchor="middle" size={12}>
        Retrieve
      </Label>
      <Label x={509} y={304} anchor="middle" size={12}>
        Cited answer
      </Label>
    </>
  );
}

const TREE_MIDS = [
  { x: 140, name: "Header" },
  { x: 320, name: "Feed" },
  { x: 500, name: "Sidebar" },
];

function Tree() {
  return (
    <>
      {TREE_MIDS.map(({ x }) => (
        <path key={x} d={`M320 84 C320 112 ${x} 112 ${x} 140`} />
      ))}
      <Panel x={262} y={44} w={116} h={40} r={20} />
      <Label x={320} y={68} anchor="middle" size={10}>
        Layout
      </Label>
      {TREE_MIDS.map(({ x, name }, i) => (
        <g key={name}>
          <path d={`M${x} 180 C${x} 206 ${x - 36} 206 ${x - 36} 232`} />
          <Flow d={`M${x} 180 C${x} 206 ${x + 36} 206 ${x + 36} 232`} dashes={6} />
          <Panel x={x - 56} y={140} w={112} h={40} />
          <Label x={x} y={164} anchor="middle" size={10}>
            {name}
          </Label>
          <Panel x={x - 66} y={232} w={60} h={34} r={8} />
          <path d={`M${x - 50} 244 H${x - 22} M${x - 50} 254 H${x - 30}`} opacity={0.6} />
          <g data-grow="y" style={delay(i)}>
            <Panel x={x + 6} y={232} w={60} h={34} r={8} solid />
            <path
              d={`M${x + 39} 239 L${x + 31} 251 H${x + 36} L${x + 33} 259 L${x + 41} 247 H${x + 36} Z`}
              stroke="none"
              className="fill-(--cover-bg)"
            />
          </g>
        </g>
      ))}
      <rect x={236} y={296} width={14} height={14} rx={3} className={SURFACE} />
      <Label x={258} y={308} size={10}>
        Server
      </Label>
      <rect
        x={340}
        y={296}
        width={14}
        height={14}
        rx={3}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <Label x={362} y={308} size={10}>
        Client
      </Label>
    </>
  );
}

const FRAME_START = 150;

const FRAME_STEP = 45;

const FRAME_TICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const LONG_STACK = [
  { x: 150, w: 270, level: 0 },
  { x: 426, w: 129, level: 0 },
  { x: 160, w: 140, level: 1 },
  { x: 306, w: 104, level: 1 },
  { x: 436, w: 84, level: 1 },
  { x: 170, w: 70, level: 2 },
  { x: 320, w: 60, level: 2 },
];

const HATCH = Array.from({ length: 35 }, (_, i) => 197 + i * 10);

const CHUNKS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const HANDLER = 2;

function Frames() {
  return (
    <>
      <Panel x={40} y={36} w={560} h={288} />
      {[58, 70, 82].map((cx) => (
        <circle key={cx} cx={cx} cy={50} r={3.5} fill="currentColor" stroke="none" opacity={0.45} />
      ))}
      <Label x={100} y={54} size={9}>
        Performance
      </Label>
      <Label x={580} y={54} anchor="end" size={9}>
        Main thread
      </Label>
      <path d="M40 64 H600" opacity={0.4} />
      <path
        d={FRAME_TICKS.map(
          (t) => `M${FRAME_START + t * FRAME_STEP} 88 V${t % 2 === 0 ? 96 : 92}`,
        ).join(" ")}
        opacity={0.5}
      />
      {[0, 2, 4, 6, 8].map((t) => (
        <g key={t} opacity={0.7}>
          <Label x={FRAME_START + t * FRAME_STEP + 4} y={84} size={7}>
            {t === 0 ? "0" : `${t * 50} ms`}
          </Label>
        </g>
      ))}
      <path d="M195 100 V290" strokeDasharray="4 4" opacity={0.35} />
      <Label x={60} y={135} size={9}>
        Long task
      </Label>
      <path d="M240 108 H555 M555 103 V113" opacity={0.7} />
      <path d="M240 102 L246 108 L240 114 L234 108 Z" fill="currentColor" stroke="none" />
      <rect
        x={150}
        y={120}
        width={405}
        height={22}
        rx={4}
        fill="currentColor"
        stroke="none"
        opacity={0.3}
      />
      <path
        d={HATCH.map((x) => `M${x} 141 L${x + 10} 121`).join(" ")}
        strokeWidth={1.5}
        opacity={0.45}
      />
      <path d="M539 120 H551 A4 4 0 0 1 555 124 V136 Z" fill="currentColor" stroke="none" />
      {LONG_STACK.map(({ x, w, level }, i) => (
        <rect
          key={`${x}-${level}`}
          data-grow="x"
          style={delay(i)}
          x={x}
          y={147 + level * 15}
          width={w}
          height={11}
          rx={2}
          fill="currentColor"
          stroke="none"
          opacity={0.22 - level * 0.04}
        />
      ))}
      <Label x={60} y={239} size={9}>
        Yielding
      </Label>
      <path d="M240 212 H282 M282 207 V217" opacity={0.7} />
      <path d="M240 206 L246 212 L240 218 L234 212 Z" fill="currentColor" stroke="none" />
      {CHUNKS.map((chunk) => {
        const x = FRAME_START + chunk * FRAME_STEP;
        const handler = chunk === HANDLER;
        return (
          <g key={chunk}>
            <rect
              x={x + 2}
              y={224}
              width={39}
              height={22}
              rx={4}
              fill="currentColor"
              stroke="none"
              opacity={handler ? 0.85 : 0.3}
              {...(handler && { "data-grow": "y" })}
            />
            <rect
              x={x + 2}
              y={251}
              width={handler ? 34 : 26 + (chunk % 3) * 4}
              height={11}
              rx={2}
              fill="currentColor"
              stroke="none"
              opacity={handler ? 0.5 : 0.22}
            />
            {chunk % 2 === 0 && (
              <rect
                x={x + 2}
                y={266}
                width={handler ? 22 : 16}
                height={11}
                rx={2}
                fill="currentColor"
                stroke="none"
                opacity={handler ? 0.35 : 0.18}
              />
            )}
          </g>
        );
      })}
      <path d="M40 290 H600" opacity={0.2} />
      <rect
        x={60}
        y={301}
        width={12}
        height={12}
        rx={2}
        fill="currentColor"
        stroke="none"
        opacity={0.3}
      />
      <path d="M61 312 L71 302" strokeWidth={1.5} opacity={0.6} />
      <Label x={80} y={311} size={8}>
        Over 50 ms
      </Label>
      <rect
        x={180}
        y={301}
        width={12}
        height={12}
        rx={2}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <Label x={200} y={311} size={8}>
        Input handler
      </Label>
      <path d="M326 307 L331 302 L336 307 L331 312 Z" fill="currentColor" stroke="none" />
      <Label x={344} y={311} size={8}>
        Input
      </Label>
    </>
  );
}

const MODULES = [
  { x: 72, name: "Deals" },
  { x: 252, name: "Billing" },
  { x: 432, name: "Reports" },
];

const KANBAN = [3, 2, 1];

const LEDGER = [0, 1, 2, 3, 4];

const REPORT_BARS = [24, 40, 32, 56, 44];

function ModuleBody({ x, index }: { x: number; index: number }) {
  if (index === 0) {
    return KANBAN.flatMap((cards, column) =>
      Array.from({ length: cards }, (_, card) => (
        <rect
          key={`${column}-${card}`}
          x={x + 16 + column * 36}
          y={156 + card * 22}
          width={28}
          height={16}
          rx={3}
          fill="currentColor"
          stroke="none"
          opacity={column === 0 && card === 0 ? 0.85 : 0.3}
        />
      )),
    );
  }
  if (index === 1) {
    return LEDGER.map((row) => (
      <path
        key={row}
        d={`M${x + 16} ${160 + row * 15} H${x + 64} M${x + 92} ${160 + row * 15} H${x + 120}`}
        opacity={row === 0 ? 0.9 : 0.4}
      />
    ));
  }
  return REPORT_BARS.map((h, bar) => (
    <rect
      key={bar}
      data-grow="y"
      style={delay(bar)}
      x={x + 16 + bar * 21}
      y={226 - h}
      width={14}
      height={h}
      rx={3}
      fill="currentColor"
      stroke="none"
      opacity={bar === 3 ? 0.85 : 0.4}
    />
  ));
}

const SWATCHES = [0.2, 0.4, 0.6, 0.85];

function Modules() {
  return (
    <>
      <Panel x={48} y={36} w={544} h={236} />
      {[68, 80, 92].map((cx) => (
        <circle key={cx} cx={cx} cy={54} r={3.5} fill="currentColor" stroke="none" opacity={0.45} />
      ))}
      <rect x={116} y={46} width={180} height={16} rx={8} opacity={0.4} />
      <Label x={568} y={59} anchor="end" size={9}>
        App shell
      </Label>
      <path d="M48 72 H592" opacity={0.5} />
      <path d="M320 72 V88 M140 88 H500 M140 88 V103 M320 88 V103 M500 88 V103" opacity={0.6} />
      {MODULES.map(({ x, name }, i) => (
        <g key={name}>
          <Flow d={`M${x + 68} 240 V286`} dashes={5} />
          <Panel x={x} y={112} w={136} h={128} />
          <rect x={x + 40} y={103} width={56} height={18} rx={9} className={SURFACE} />
          <Label x={x + 68} y={115} anchor="middle" size={8}>
            index
          </Label>
          <Label x={x + 16} y={146} size={10}>
            {name}
          </Label>
          <ModuleBody x={x} index={i} />
        </g>
      ))}
      <Panel x={48} y={286} w={544} h={40} />
      <Label x={72} y={311} size={10}>
        Design system
      </Label>
      {SWATCHES.map((opacity, i) => (
        <circle
          key={opacity}
          cx={496 + i * 20}
          cy={306}
          r={7}
          fill="currentColor"
          stroke="none"
          opacity={opacity}
        />
      ))}
      <circle cx={576} cy={306} r={7} />
    </>
  );
}

const ROLLOUT = [
  { x: 120, step: "5%" },
  { x: 266, step: "25%" },
  { x: 413, step: "50%" },
  { x: 560, step: "100%" },
];

function Canary() {
  return (
    <>
      <path
        d="M119 160 C180 160 190 110 250 110"
        strokeWidth={8}
        strokeLinecap="butt"
        opacity={0.35}
      />
      <Flow d="M120 160 C180 160 190 210 250 210" dashes={15} />
      <circle cx={102} cy={166} r={24} fill="currentColor" stroke="none" opacity={0.14} />
      <circle cx={96} cy={160} r={24} className={SURFACE} />
      <path d="M84 160 H92 C100 160 100 152 108 152 M92 160 C100 160 100 168 108 168" />
      <Panel x={250} y={80} w={160} h={60} />
      <Label x={270} y={104} size={9}>
        Stable
      </Label>
      <Label x={390} y={126} anchor="end" size={20}>
        95%
      </Label>
      <Panel x={250} y={180} w={160} h={60} solid />
      <g className="text-(--cover-bg)">
        <Label x={270} y={204} size={9}>
          Canary
        </Label>
        <Label x={390} y={226} anchor="end" size={20}>
          5%
        </Label>
      </g>
      <Panel x={440} y={80} w={152} h={160} />
      <Label x={456} y={104} size={9}>
        Error rate
      </Label>
      <path d="M456 140 H576" strokeDasharray="5 5" opacity={0.6} />
      <Label x={576} y={133} anchor="end" size={8}>
        SLO
      </Label>
      <path data-grow="x" d="M456 196 L476 188 L496 200 L516 184 L536 192 L556 180 L572 186" />
      <circle cx={576} cy={186} r={4} fill="currentColor" stroke="none" />
      <circle cx={466} cy={222} r={8} fill="currentColor" stroke="none" opacity={0.85} />
      <path d="M462.5 222 l2.5 2.5 l4.5 -5" className="stroke-(--cover-bg)" />
      <Label x={482} y={226} size={9}>
        Healthy
      </Label>
      <path d="M120 296 H560" strokeWidth={4} opacity={0.25} />
      <path data-grow="x" d="M120 296 H413" strokeWidth={4} opacity={0.85} />
      {ROLLOUT.map(({ x, step }, i) => (
        <g key={step}>
          <circle cx={x} cy={296} r={11} className={SURFACE} {...(i < 3 && { stroke: "none" })} />
          {i < 3 ? (
            <>
              <circle cx={x} cy={296} r={11} fill="currentColor" stroke="none" opacity={0.85} />
              <path d={`M${x - 4} 296 l3 3 l5 -6`} className="stroke-(--cover-bg)" />
            </>
          ) : (
            <circle cx={x} cy={296} r={3} fill="currentColor" stroke="none" />
          )}
          <Label x={x} y={328} anchor="middle" size={10}>
            {step}
          </Label>
        </g>
      ))}
    </>
  );
}

const CHAIN_NAMES = ["Source", "Deps", "Build", "Sign", "Deploy"];

const CHAIN_TOP = 88;

const CHAIN_SEAL = 236;

function ChainIcon({ index, cx, cy }: { index: number; cx: number; cy: number }) {
  if (index === 0) {
    return (
      <>
        <circle cx={cx - 8} cy={cy - 11} r={4} />
        <circle cx={cx - 8} cy={cy + 11} r={4} />
        <circle cx={cx + 8} cy={cy - 5} r={4} />
        <path
          d={`M${cx - 8} ${cy - 7} V${cy + 7} M${cx + 8} ${cy - 1} C${cx + 8} ${cy + 5} ${cx - 8} ${cy + 3} ${cx - 8} ${cy + 7}`}
        />
      </>
    );
  }
  if (index === 1) {
    return (
      <path
        d={`M${cx} ${cy - 12} L${cx + 11} ${cy - 6} V${cy + 6} L${cx} ${cy + 12} L${cx - 11} ${cy + 6} V${cy - 6} Z M${cx - 11} ${cy - 6} L${cx} ${cy} L${cx + 11} ${cy - 6} M${cx} ${cy} V${cy + 12}`}
      />
    );
  }
  if (index === 2) {
    return (
      <>
        <rect x={cx - 14} y={cy - 11} width={28} height={22} rx={3} />
        <path d={`M${cx - 8} ${cy - 4} l4 4 l-4 4 M${cx - 1} ${cy + 4} H${cx + 7}`} />
      </>
    );
  }
  if (index === 3) {
    return (
      <g className="text-(--cover-bg)">
        <rect x={cx - 9} y={cy - 2} width={18} height={13} rx={3} />
        <path d={`M${cx - 5} ${cy - 2} V${cy - 7} A5 5 0 0 1 ${cx + 5} ${cy - 7} V${cy - 2}`} />
        <circle cx={cx} cy={cy + 4.5} r={1.5} fill="currentColor" stroke="none" />
      </g>
    );
  }
  return (
    <>
      <rect x={cx - 13} y={cy - 12} width={26} height={10} rx={3} />
      <rect x={cx - 13} y={cy + 2} width={26} height={10} rx={3} />
      <circle cx={cx - 7} cy={cy - 7} r={1.5} fill="currentColor" stroke="none" />
      <circle cx={cx - 7} cy={cy + 7} r={1.5} fill="currentColor" stroke="none" />
    </>
  );
}

function Chain() {
  return (
    <>
      {CHAIN_NAMES.map((name, i) => {
        const x = 48 + i * 112;
        const cx = x + 42;
        return (
          <g key={name}>
            <Flow d={`M${cx} ${CHAIN_TOP + 84} V${CHAIN_SEAL - 10}`} dashes={6} />
            {i < 4 && <path d={`M${cx + 10} ${CHAIN_SEAL} H${cx + 102}`} opacity={0.4} />}
            <Panel x={x} y={CHAIN_TOP} w={84} h={84} solid={i === 3} />
            <ChainIcon index={i} cx={cx} cy={CHAIN_TOP + 34} />
            <g {...(i === 3 && { className: "text-(--cover-bg)" })}>
              <Label x={cx} y={CHAIN_TOP + 70} anchor="middle" size={9}>
                {name}
              </Label>
            </g>
            <g data-grow="y" style={delay(i)}>
              <circle cx={cx} cy={CHAIN_SEAL} r={10} className={SURFACE} stroke="none" />
              <circle
                cx={cx}
                cy={CHAIN_SEAL}
                r={10}
                fill="currentColor"
                stroke="none"
                opacity={0.85}
              />
              <path d={`M${cx - 4} ${CHAIN_SEAL} l3 3 l5 -6`} className="stroke-(--cover-bg)" />
            </g>
          </g>
        );
      })}
      <Label x={320} y={292} anchor="middle" size={12}>
        Verified at every link
      </Label>
    </>
  );
}

const DIFF_ROWS = [
  { w: 150, sign: "" },
  { w: 190, sign: "" },
  { w: 120, sign: "-" },
  { w: 170, sign: "-" },
  { w: 200, sign: "+" },
  { w: 160, sign: "+" },
  { w: 110, sign: "" },
  { w: 140, sign: "" },
];

const GATES = [
  { y: 84, name: "Lint" },
  { y: 136, name: "Tests" },
  { y: 188, name: "AI" },
];

function Review() {
  return (
    <>
      <Panel x={52} y={48} w={340} h={260} />
      {[72, 84, 96].map((cx) => (
        <circle key={cx} cx={cx} cy={67} r={3.5} fill="currentColor" stroke="none" opacity={0.45} />
      ))}
      <Label x={114} y={71} size={9}>
        Pull request
      </Label>
      <path d="M52 86 H392" opacity={0.4} />
      {DIFF_ROWS.map(({ w, sign }, row) => {
        const y = 104 + row * 24;
        return (
          <g key={y}>
            {sign !== "" && (
              <rect
                x={53}
                y={y - 10}
                width={338}
                height={20}
                fill="currentColor"
                stroke="none"
                opacity={sign === "+" ? 0.18 : 0.08}
              />
            )}
            <path d={`M68 ${y} H78`} opacity={0.35} />
            {sign === "-" && <path d={`M90 ${y} H98`} />}
            {sign === "+" && <path d={`M90 ${y} H98 M94 ${y - 4} V${y + 4}`} />}
            <path d={`M110 ${y} H${110 + w}`} opacity={sign === "+" ? 0.9 : 0.55} />
          </g>
        );
      })}
      <path d={sparkle(376, 224, 6)} fill="currentColor" stroke="none" />
      <Panel x={286} y={236} w={196} h={68} />
      <path d={sparkle(306, 256, 7)} fill="currentColor" stroke="none" />
      <Label x={320} y={260} size={9}>
        AI review
      </Label>
      <path d="M306 278 H462 M306 292 H420" opacity={0.6} />
      <Label x={548} y={58} anchor="middle" size={9}>
        Gates
      </Label>
      <Flow d="M548 98 V122" dashes={3} />
      <Flow d="M548 150 V174" dashes={3} />
      <Flow d="M548 202 V232" dashes={3} />
      {GATES.map(({ y, name }, i) => (
        <g key={name}>
          <g data-grow="y" style={delay(i)}>
            <circle cx={548} cy={y} r={14} className={SURFACE} stroke="none" />
            <circle cx={548} cy={y} r={14} fill="currentColor" stroke="none" opacity={0.85} />
            {i < 2 ? (
              <path d={`M543 ${y} l3.5 3.5 l6 -7`} className="stroke-(--cover-bg)" />
            ) : (
              <path d={sparkle(548, y, 7)} stroke="none" className="fill-(--cover-bg)" />
            )}
          </g>
          <Label x={570} y={y + 4} size={8}>
            {name}
          </Label>
        </g>
      ))}
      <circle cx={548} cy={254} r={22} className={SURFACE} />
      <circle cx={548} cy={246} r={7} />
      <path d="M531 268 A17 11 0 0 1 565 268" />
      <Label x={548} y={300} anchor="middle" size={10}>
        Intent
      </Label>
    </>
  );
}

const SERVERS = [
  { y: 56, d: "M298 180 C350 180 350 88 398 88" },
  { y: 148, d: "M298 180 H398" },
  { y: 240, d: "M298 180 C350 180 350 272 398 272" },
];

function Stateless() {
  return (
    <>
      <Panel x={48} y={52} w={120} h={48} dashed />
      <Label x={108} y={81} anchor="middle" size={9}>
        Session
      </Label>
      <path d="M64 78 H152" opacity={0.7} />
      <Panel x={48} y={132} w={120} h={140} />
      <Label x={64} y={156} size={9}>
        Client
      </Label>
      {[0, 1, 2].map((row) => {
        const y = 172 + row * 30;
        return (
          <g key={y} data-grow="x" style={delay(row)}>
            <rect x={64} y={y} width={88} height={20} rx={6} opacity={0.6} />
            <Label x={74} y={y + 14} size={7}>
              _meta
            </Label>
          </g>
        );
      })}
      <Arrow d="M168 180 H227" length={59} from={{ x: 168, y: 180 }} tip={{ x: 236, y: 180 }} />
      <circle cx={274} cy={186} r={30} fill="currentColor" stroke="none" opacity={0.14} />
      <circle cx={268} cy={180} r={30} className={SURFACE} stroke="none" />
      <circle cx={268} cy={180} r={30} fill="currentColor" stroke="none" opacity={0.85} />
      <path
        d="M254 180 H264 M264 180 C272 180 272 170 282 170 M264 180 C272 180 272 190 282 190 M264 180 H282"
        className="stroke-(--cover-bg)"
      />
      <Label x={268} y={236} anchor="middle" size={8}>
        Round robin
      </Label>
      {SERVERS.map(({ y, d }, i) => (
        <g key={y}>
          <Flow d={d} dashes={i === 1 ? 10 : 15} />
          <Panel x={400} y={y} w={192} h={64} />
          <circle cx={424} cy={y + 32} r={4} fill="currentColor" stroke="none" />
          <Label x={440} y={y + 29} size={9}>
            MCP server
          </Label>
          <path d={`M440 ${y + 44} H${520 + i * 12}`} opacity={0.5} />
        </g>
      ))}
      <Label x={320} y={336} anchor="middle" size={10}>
        Every request carries its own context
      </Label>
    </>
  );
}

const MODULE_GRID = [0, 1, 2, 3, 4, 5, 6, 7];

const CHUNKS_OUT = [
  { y: 60, w: 52, d: "M400 180 C440 180 440 92 471 92" },
  { y: 148, w: 36, d: "M400 180 H471" },
  { y: 236, w: 60, d: "M400 180 C440 180 440 268 471 268" },
];

function Bundler() {
  return (
    <>
      {[
        { y: 72, name: "Dev", d: "M176 108 C216 108 216 160 254 160" },
        { y: 216, name: "Build", d: "M176 252 C216 252 216 200 254 200" },
      ].map(({ y, name, d }) => (
        <g key={name}>
          <Flow d={d} dashes={8} />
          <Panel x={48} y={y} w={128} h={72} />
          <Label x={64} y={y + 24} size={9}>
            {name}
          </Label>
          {MODULE_GRID.map((cell) => (
            <rect
              key={cell}
              x={64 + (cell % 4) * 26}
              y={y + 36 + Math.floor(cell / 4) * 16}
              width={18}
              height={10}
              rx={3}
              opacity={0.55}
            />
          ))}
        </g>
      ))}
      <Panel x={256} y={124} w={144} h={112} solid />
      <g className="text-(--cover-bg)">
        <path d="M330 146 L314 172 H328 L322 194 L340 166 H326 Z" fill="currentColor" />
        <Label x={328} y={220} anchor="middle" size={10}>
          Rolldown
        </Label>
      </g>
      {CHUNKS_OUT.map(({ y, w, d }, i) => (
        <g key={y}>
          <path d={d} opacity={0.6} />
          <Head x={480} y={y + 32} />
          <path
            d={`M488 ${y} H566 L584 ${y + 18} V${y + 64} H488 Z`}
            fill="currentColor"
            stroke="none"
            opacity={0.14}
            transform="translate(6 6)"
          />
          <path d={`M488 ${y} H566 L584 ${y + 18} V${y + 64} H488 Z`} className={SURFACE} />
          <path d={`M566 ${y} V${y + 18} H584`} />
          <path data-grow="x" style={delay(i)} d={`M502 ${y + 30} H${502 + w}`} />
          <path d={`M502 ${y + 44} H${502 + w - 16}`} opacity={0.5} />
        </g>
      ))}
      <Label x={320} y={316} anchor="middle" size={10}>
        One bundler, dev to production
      </Label>
    </>
  );
}

function Handshake() {
  return (
    <>
      {[
        { x: 40, name: "Client" },
        { x: 488, name: "Server" },
      ].map(({ x, name }) => (
        <g key={name}>
          <Panel x={x} y={60} w={112} h={180} />
          <Label x={x + 56} y={88} anchor="middle" size={9}>
            {name}
          </Label>
          <path d={`M${x + 20} 104 H${x + 92}`} opacity={0.4} />
          <rect x={x + 36} y={150} width={40} height={30} rx={5} />
          <path d={`M${x + 44} 150 V140 A12 12 0 0 1 ${x + 68} 140 V150`} />
        </g>
      ))}
      <Label x={320} y={84} anchor="middle" size={9}>
        ClientHello
      </Label>
      <Arrow d="M152 98 H479" length={327} from={{ x: 152, y: 98 }} tip={{ x: 488, y: 98 }} />
      <rect x={176} y={112} width={12} height={16} rx={3} fill="currentColor" stroke="none" />
      <rect
        data-grow="x"
        x={196}
        y={112}
        width={268}
        height={16}
        rx={3}
        fill="currentColor"
        stroke="none"
        opacity={0.5}
      />
      <Label x={176} y={146} size={7}>
        32 B
      </Label>
      <Label x={464} y={146} anchor="end" size={7}>
        1,184 B
      </Label>
      <Label x={320} y={178} anchor="middle" size={9}>
        ServerHello
      </Label>
      <Arrow
        d="M488 192 H161"
        length={327}
        from={{ x: 488, y: 192 }}
        tip={{ x: 152, y: 192 }}
        angle={180}
      />
      <Label x={232} y={236} anchor="middle" size={8}>
        X25519
      </Label>
      <Label x={408} y={236} anchor="middle" size={8}>
        ML-KEM-768
      </Label>
      <Flow d="M232 248 C232 276 268 288 296 288" dashes={8} />
      <Flow d="M408 248 C408 276 372 288 344 288" dashes={8} />
      <g data-grow="y">
        <circle cx={320} cy={288} r={22} className={SURFACE} stroke="none" />
        <circle cx={320} cy={288} r={22} fill="currentColor" stroke="none" opacity={0.85} />
        <g className="text-(--cover-bg)">
          <rect x={311} y={287} width={18} height={13} rx={3} />
          <path d="M315 287 V282 A5 5 0 0 1 325 282 V287" />
        </g>
      </g>
      <Label x={320} y={340} anchor="middle" size={10}>
        Secure while either holds
      </Label>
    </>
  );
}

const EVAL_ROWS = [
  { w: 150, pass: true },
  { w: 190, pass: true },
  { w: 120, pass: false },
  { w: 170, pass: true },
  { w: 140, pass: true },
  { w: 180, pass: true },
];

const EVAL_BARS = [62, 74, 70, 86, 96];

const EVAL_AXIS = 284;

const EVAL_GATE = 95;

function Evals() {
  return (
    <>
      <Panel x={48} y={52} w={296} h={256} />
      <Label x={68} y={78} size={9}>
        Eval suite
      </Label>
      <Label x={324} y={78} anchor="end" size={9}>
        pass^3
      </Label>
      <path d="M48 92 H344" opacity={0.4} />
      {EVAL_ROWS.map(({ w, pass }, i) => {
        const y = 116 + i * 32;
        return (
          <g key={y}>
            <path d={`M68 ${y} H${68 + w}`} opacity={0.6} />
            {pass ? (
              <g data-grow="y" style={delay(i)}>
                <circle cx={316} cy={y} r={10} className={SURFACE} stroke="none" />
                <circle cx={316} cy={y} r={10} fill="currentColor" stroke="none" opacity={0.85} />
                <path d={`M312 ${y} l3 3 l5 -6`} className="stroke-(--cover-bg)" />
              </g>
            ) : (
              <g>
                <circle cx={316} cy={y} r={10} className={SURFACE} strokeDasharray="4 4" />
                <path d={`M312 ${y - 4} l8 8 M320 ${y - 4} l-8 8`} />
              </g>
            )}
          </g>
        );
      })}
      <Label x={388} y={78} size={9}>
        Regression gate
      </Label>
      <path d={`M388 ${EVAL_AXIS} H596`} opacity={0.4} />
      <path d={`M388 ${EVAL_AXIS - EVAL_GATE * 1.8} H596`} strokeDasharray="5 5" opacity={0.7} />
      <Label x={596} y={EVAL_AXIS - EVAL_GATE * 1.8 - 8} anchor="end" size={8}>
        95%
      </Label>
      {EVAL_BARS.map((value, i) => {
        const x = 396 + i * 40;
        const last = i === EVAL_BARS.length - 1;
        return (
          <path
            key={x}
            data-grow="y"
            style={delay(i)}
            d={barPath({ x, top: EVAL_AXIS - value * 1.8, bottom: EVAL_AXIS, w: 26, r: 5 })}
            fill="currentColor"
            stroke="none"
            opacity={last ? 0.85 : 0.3}
          />
        );
      })}
      <Label x={492} y={308} anchor="middle" size={8}>
        Each change, graded
      </Label>
    </>
  );
}

const SPANS = [
  { name: "invoke_agent", from: 0, to: 392 },
  { name: "chat", from: 8, to: 70 },
  { name: "execute_tool", from: 78, to: 112 },
  { name: "chat", from: 120, to: 176 },
  { name: "execute_tool", from: 184, to: 322 },
  { name: "chat", from: 330, to: 392 },
];

const SPAN_LEFT = 200;

const SPAN_SLOW = 4;

function Spans() {
  return (
    <>
      <path d={`M${SPAN_LEFT} 52 H${SPAN_LEFT + 392}`} opacity={0.4} />
      {[0, 1, 2, 3, 4].map((tick) => (
        <path
          key={tick}
          d={`M${SPAN_LEFT + tick * 98} 46 V58 M${SPAN_LEFT + tick * 98} 64 V300`}
          opacity={tick === 0 ? 0.4 : 0.15}
        />
      ))}
      {SPANS.map(({ name, from, to }, i) => {
        const y = 84 + i * 38;
        const slow = i === SPAN_SLOW;
        return (
          <g key={`${name}-${from}`}>
            <Label x={i === 0 ? 48 : 64} y={y + 5} size={8}>
              {name}
            </Label>
            {i > 0 && <path d={`M52 ${y - 30} V${y} H58`} opacity={0.35} />}
            <rect
              data-grow="x"
              style={delay(i)}
              x={SPAN_LEFT + from}
              y={y - 8}
              width={to - from}
              height={16}
              rx={4}
              {...(i === 0
                ? { className: SURFACE }
                : { fill: "currentColor", stroke: "none", opacity: slow ? 0.85 : 0.35 })}
            />
          </g>
        );
      })}
      <Label x={SPAN_LEFT + 253} y={330} anchor="middle" size={9}>
        The slow step, found
      </Label>
      <path d={`M${SPAN_LEFT + 253} 316 V${84 + SPAN_SLOW * 38 + 12}`} strokeDasharray="5 5" />
    </>
  );
}

function Verdict({ x, y, pass, index }: Point & { pass: boolean; index: number }) {
  return pass ? (
    <g data-grow="y" style={delay(index)}>
      <circle cx={x} cy={y} r={9} className={SURFACE} stroke="none" />
      <circle cx={x} cy={y} r={9} fill="currentColor" stroke="none" opacity={0.85} />
      <path d={`M${x - 4} ${y} l3 3 l5 -6`} className="stroke-(--cover-bg)" />
    </g>
  ) : (
    <g>
      <circle cx={x} cy={y} r={9} className={SURFACE} strokeDasharray="4 4" />
      <path d={`M${x - 3.5} ${y - 3.5} l7 7 M${x + 3.5} ${y - 3.5} l-7 7`} />
    </g>
  );
}

const SHELL_ROWS = ["$ npm install", "$ npm test", "$ git push"];

function Sandbox() {
  return (
    <>
      <Panel x={48} y={56} w={256} h={248} dashed />
      <Label x={64} y={82} size={9}>
        Sandbox
      </Label>
      <Panel x={72} y={100} w={208} h={128} />
      {SHELL_ROWS.map((row, i) => {
        const y = 116 + i * 34;
        return (
          <g key={row} data-grow="x" style={delay(i)}>
            <rect x={88} y={y} width={136 - i * 16} height={22} rx={6} opacity={0.6} />
            <Label x={98} y={y + 15} size={7}>
              {row}
            </Label>
          </g>
        );
      })}
      <rect x={72} y={248} width={208} height={36} rx={10} strokeDasharray="5 5" />
      <Label x={176} y={270} anchor="middle" size={8}>
        Placeholder token
      </Label>
      <Arrow d="M304 180 H337" length={33} from={{ x: 304, y: 180 }} tip={{ x: 346, y: 180 }} />
      <circle cx={384} cy={186} r={32} fill="currentColor" stroke="none" opacity={0.14} />
      <circle cx={378} cy={180} r={32} className={SURFACE} stroke="none" />
      <circle cx={378} cy={180} r={32} fill="currentColor" stroke="none" opacity={0.85} />
      <path
        d="M378 164 L390 169 V179 C390 187 385 192 378 195 C371 192 366 187 366 179 V169 Z"
        className="stroke-(--cover-bg)"
      />
      <Label x={378} y={238} anchor="middle" size={8}>
        Egress proxy
      </Label>
      <Flow d="M410 168 C440 168 440 104 470 104" dashes={10} />
      <Panel x={472} y={76} w={128} h={56} />
      <path d="M492 104 L498 110 L510 98" />
      <Label x={522} y={108} size={9}>
        Registry
      </Label>
      <path d="M410 192 C436 192 436 256 452 256" strokeDasharray="5 5" opacity={0.6} />
      <path d="M456 250 L466 262 M466 250 L456 262" />
      <Panel x={480} y={228} w={120} h={56} dashed />
      <Label x={540} y={260} anchor="middle" size={9}>
        Unknown
      </Label>
      <Label x={320} y={340} anchor="middle" size={10}>
        Default-deny egress
      </Label>
    </>
  );
}

const HEALTH_TILES = [
  { y: 44, name: "Latency p95", value: "1.2 s" },
  { y: 188, name: "Error rate", value: "0.4%" },
];

const LATENCY_LINE = [132, 128, 134, 129, 131, 127, 132, 129];

const ERROR_BARS = [6, 10, 5, 8, 6, 9, 7];

const CHART_LEFT = 264;

const CHART_STEP = 30;

const CHART_RIGHT = CHART_LEFT + 10 * CHART_STEP;

/** Pass rate of the version already in production, as y positions. */
const STABLE_COHORT = [142, 138, 144, 140, 137, 141, 139, 143, 138, 140, 139];

/** Index on the time axis where the new version starts taking traffic. */
const COHORT_START = 4;

const NEW_COHORT = [141, 146, 158, 178, 200, 214, 222];

function chartPoints(values: readonly number[], from = 0) {
  return values.map((y, i) => `${CHART_LEFT + (from + i) * CHART_STEP} ${y}`);
}

function Signals() {
  const stable = chartPoints(STABLE_COHORT);
  const fresh = chartPoints(NEW_COHORT, COHORT_START);
  const gap = [...fresh, ...stable.slice(COHORT_START).reverse()];
  const rollout = CHART_LEFT + COHORT_START * CHART_STEP;
  const last = NEW_COHORT.at(-1) ?? 0;

  return (
    <>
      {HEALTH_TILES.map(({ y, name, value }, i) => (
        <g key={name}>
          <Panel x={40} y={y} w={176} h={124} />
          <Label x={58} y={y + 26} size={8}>
            {name}
          </Label>
          <Verdict x={192} y={y + 22} pass index={i} />
          <Label x={58} y={y + 64} size={16}>
            {value}
          </Label>
          {i === 0 ? (
            <path
              d={LATENCY_LINE.map((top, x) => `${x === 0 ? "M" : "L"}${58 + x * 20} ${top}`).join(
                " ",
              )}
              opacity={0.6}
            />
          ) : (
            <>
              <path d={`M58 ${y + 104} H198`} opacity={0.4} />
              {ERROR_BARS.map((height, bar) => (
                <path
                  key={bar}
                  data-grow="y"
                  style={delay(bar)}
                  d={barPath({
                    x: 58 + bar * 20,
                    top: y + 104 - height * 2,
                    bottom: y + 104,
                    w: 12,
                    r: 3,
                  })}
                  fill="currentColor"
                  stroke="none"
                  opacity={0.3}
                />
              ))}
            </>
          )}
        </g>
      ))}
      <Panel x={240} y={44} w={360} h={268} />
      <Label x={258} y={70} size={9}>
        Eval pass rate
      </Label>
      <path d="M500 66 H516" opacity={0.45} />
      <Label x={522} y={70} size={8}>
        v11
      </Label>
      <path d="M550 66 H566" strokeWidth={3} />
      <Label x={572} y={70} size={8}>
        v12
      </Label>
      <path d="M240 86 H600" opacity={0.4} />
      {[124, 184, 244].map((y) => (
        <path key={y} d={`M${CHART_LEFT} ${y} H${CHART_RIGHT}`} opacity={0.15} />
      ))}
      <path d={`M${CHART_LEFT} 284 H${CHART_RIGHT}`} opacity={0.4} />
      <path d={`M${rollout} 100 V284`} strokeDasharray="5 5" opacity={0.5} />
      <Label x={rollout + 6} y={108} size={7}>
        Rollout
      </Label>
      <path
        data-grow="y"
        d={`M${gap.join(" L")} Z`}
        fill="currentColor"
        stroke="none"
        opacity={0.14}
      />
      <path d={`M${stable.join(" L")}`} opacity={0.45} />
      <path d={`M${fresh.join(" L")}`} strokeWidth={3} />
      <circle cx={CHART_RIGHT} cy={last} r={4} fill="currentColor" stroke="none" />
      <circle cx={548} cy={258} r={14} className={SURFACE} stroke="none" />
      <circle cx={548} cy={258} r={14} fill="currentColor" stroke="none" opacity={0.85} />
      <path
        d="M541 262 C543 260 542 251 548 250 C554 251 553 260 555 262 Z M546 265.5 H550"
        className="stroke-(--cover-bg)"
      />
      <Label x={526} y={262} anchor="end" size={8}>
        Quality alert
      </Label>
      <Label x={320} y={340} anchor="middle" size={10}>
        Ops green, quality falling
      </Label>
    </>
  );
}

const TOOL_ROWS = ["add_to_cart", "start_return", "track_order"];

function Webtools() {
  return (
    <>
      <Panel x={40} y={40} w={356} h={272} />
      {[60, 74, 88].map((cx) => (
        <circle key={cx} cx={cx} cy={62} r={3.5} fill="currentColor" stroke="none" opacity={0.45} />
      ))}
      <rect x={108} y={52} width={268} height={20} rx={10} opacity={0.5} />
      <path d="M40 84 H396" opacity={0.4} />
      <rect
        x={60}
        y={100}
        width={120}
        height={104}
        rx={8}
        fill="currentColor"
        stroke="none"
        opacity={0.14}
      />
      <circle cx={152} cy={126} r={8} opacity={0.6} />
      <path d="M72 190 L104 152 L124 174 L138 160 L168 190" opacity={0.6} />
      <path d="M196 112 H316" strokeWidth={3} />
      <path d="M196 132 H286 M196 150 H306" opacity={0.6} />
      <Label x={196} y={186} size={12}>
        $48
      </Label>
      <rect
        x={264}
        y={166}
        width={112}
        height={32}
        rx={8}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <g className="text-(--cover-bg)">
        <Label x={320} y={185} anchor="middle" size={8}>
          Add to cart
        </Label>
      </g>
      <Label x={60} y={238} size={7}>
        Return form
      </Label>
      <rect x={60} y={250} width={208} height={32} rx={8} strokeDasharray="5 5" />
      <path data-grow="x" d="M74 266 H190" opacity={0.6} />
      <rect x={280} y={250} width={96} height={32} rx={8} />
      <Label x={328} y={270} anchor="middle" size={7}>
        Submit
      </Label>
      <Panel x={428} y={40} w={172} h={168} />
      <Label x={446} y={66} size={8}>
        modelContext
      </Label>
      <path d="M428 80 H600" opacity={0.4} />
      {TOOL_ROWS.map((name, i) => {
        const y = 106 + i * 36;
        return (
          <g key={name}>
            {i === 0 && (
              <rect
                data-grow="x"
                x={429}
                y={y - 16}
                width={170}
                height={32}
                fill="currentColor"
                stroke="none"
                opacity={0.14}
              />
            )}
            <rect
              x={446}
              y={y - 6}
              width={12}
              height={12}
              rx={3}
              fill="currentColor"
              stroke="none"
              opacity={i === 0 ? 0.85 : 0.45}
            />
            <Label x={468} y={y + 3} size={7}>
              {name}
            </Label>
            <g opacity={0.6}>
              <Label x={584} y={y + 3} anchor="end" size={8}>
                {"{}"}
              </Label>
            </g>
          </g>
        );
      })}
      <Flow d="M428 106 C404 106 400 182 380 182" dashes={10} />
      <circle cx={546} cy={274} r={28} fill="currentColor" stroke="none" opacity={0.14} />
      <circle cx={540} cy={268} r={28} className={SURFACE} stroke="none" />
      <circle cx={540} cy={268} r={28} fill="currentColor" stroke="none" opacity={0.85} />
      <path d={sparkle(540, 268, 13)} className="stroke-(--cover-bg)" />
      <Arrow
        d="M540 240 V228"
        length={12}
        from={{ x: 540, y: 240 }}
        tip={{ x: 540, y: 218 }}
        angle={-90}
      />
      <Label x={540} y={322} anchor="middle" size={8}>
        Browser agent
      </Label>
      <Label x={218} y={340} anchor="middle" size={10}>
        Tools, not screenshots
      </Label>
    </>
  );
}

const HEAP = [
  true,
  false,
  true,
  true,
  false,
  false,
  true,
  true,
  false,
  true,
  false,
  true,
  true,
  false,
  true,
  false,
  true,
  false,
  true,
  true,
];

const PACKED = HEAP.filter(Boolean).length;

function HeapPage({ x, index, live }: { x: number; index: number; live: boolean }) {
  return (
    <rect
      x={x + 18 + (index % 5) * 40}
      y={152 + Math.floor(index / 5) * 32}
      width={32}
      height={22}
      rx={5}
      {...(live
        ? { fill: "currentColor", stroke: "none", opacity: 0.85 }
        : { strokeDasharray: "4 4", opacity: 0.45 })}
    />
  );
}

function Repack() {
  return (
    <>
      <rect
        x={72}
        y={40}
        width={180}
        height={32}
        rx={16}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <g className="text-(--cover-bg)">
        <Label x={162} y={60} anchor="middle" size={9}>
          Reads and writes
        </Label>
      </g>
      <Flow d="M162 74 V104" dashes={3} />
      <Panel x={48} y={106} w={228} h={184} />
      <Label x={66} y={133} size={10}>
        Orders
      </Label>
      <circle cx={256} cy={129} r={4} fill="currentColor" stroke="none" />
      <path d="M48 143 H276" opacity={0.4} />
      {HEAP.map((live, i) => (
        <HeapPage key={i} x={48} index={i} live={live} />
      ))}
      <Label x={320} y={160} anchor="middle" size={8}>
        Copy
      </Label>
      <Arrow d="M290 174 H341" length={51} from={{ x: 290, y: 174 }} tip={{ x: 351, y: 174 }} />
      <Label x={320} y={224} anchor="middle" size={8}>
        Replay
      </Label>
      <Flow d="M290 238 H341" dashes={5} />
      <Head x={351} y={238} />
      <Panel x={364} y={106} w={228} h={184} />
      <Label x={382} y={133} size={10}>
        New copy
      </Label>
      <path d="M364 143 H592" opacity={0.4} />
      {Array.from({ length: PACKED }, (_, i) => (
        <g key={i} data-grow="x" style={delay(i / 2)}>
          <HeapPage x={364} index={i} live />
        </g>
      ))}
      <rect x={382} y={246} width={192} height={28} rx={6} strokeDasharray="5 5" opacity={0.6} />
      <Label x={478} y={263} anchor="middle" size={8}>
        Space returned
      </Label>
      <path d="M478 104 V76 Q478 56 458 56 H268" opacity={0.6} strokeDasharray="5 5" />
      <Head x={258} y={56} angle={180} />
      <Label x={368} y={46} anchor="middle" size={8}>
        Swap
      </Label>
      <Label x={320} y={330} anchor="middle" size={11}>
        Rebuilt while it serves
      </Label>
    </>
  );
}

const PASSES = [
  { name: "Parse", x: 120, w: 76, opacity: 0.45 },
  { name: "Bind", x: 200, w: 52, opacity: 0.3 },
  { name: "Check", x: 256, w: 236, opacity: 0.45 },
  { name: "Emit", x: 496, w: 64, opacity: 0.3 },
];

const WORKERS = [44, 38, 42, 34];

function Compiler() {
  return (
    <>
      <Panel x={48} y={44} w={544} h={252} />
      {[68, 84, 100].map((cx) => (
        <circle key={cx} cx={cx} cy={66} r={3.5} fill="currentColor" stroke="none" opacity={0.5} />
      ))}
      <Label x={120} y={70} size={9}>
        tsc --noEmit
      </Label>
      <Label x={572} y={70} anchor="end" size={9}>
        Build time
      </Label>
      <path d="M48 86 H592" opacity={0.4} />
      <Label x={68} y={131} size={12}>
        6.0
      </Label>
      {PASSES.map(({ name, x, w, opacity }, i) => (
        <g key={name}>
          <rect
            data-grow="x"
            style={delay(i)}
            x={x}
            y={110}
            width={w}
            height={34}
            rx={6}
            fill="currentColor"
            stroke="none"
            opacity={opacity}
          />
          <Label x={x + w / 2} y={131} anchor="middle" size={8}>
            {name}
          </Label>
        </g>
      ))}
      <path d="M560 152 V272" strokeDasharray="5 5" opacity={0.5} />
      <Label x={68} y={223} size={12}>
        7.0
      </Label>
      {WORKERS.map((w, i) => (
        <rect
          key={w}
          data-grow="x"
          style={delay(i)}
          x={120}
          y={174 + i * 24}
          width={w}
          height={18}
          rx={5}
          fill="currentColor"
          stroke="none"
          opacity={0.85}
        />
      ))}
      <path d="M172 166 V272" strokeDasharray="5 5" opacity={0.5} />
      <path d="M188 219 H258 M462 219 H544" opacity={0.6} />
      <Head x={182} y={219} angle={180} />
      <Head x={550} y={219} />
      <Label x={360} y={227} anchor="middle" size={44}>
        10x
      </Label>
      <Label x={360} y={254} anchor="middle" size={9}>
        Checked in parallel
      </Label>
      <Label x={320} y={334} anchor="middle" size={11}>
        Same types, native speed
      </Label>
    </>
  );
}

const RUNS = [
  { y: 52, name: "First call", cached: false, d: "M288 100 C330 100 330 136 378 136" },
  { y: 192, name: "Next call", cached: true, d: "M288 240 C330 240 330 204 378 204" },
];

const USAGE = [
  { name: "Cache read", w: 28 },
  { name: "Input", w: 64 },
  { name: "Output", w: 132 },
];

const RECEIPT =
  "M380 54 A10 10 0 0 1 390 44 H582 A10 10 0 0 1 592 54 V292 L574.3 280 L556.7 292 L539 280 L521.3 292 L503.7 280 L486 292 L468.3 280 L450.7 292 L433 280 L415.3 292 L397.7 280 L380 292 Z";

function Meter() {
  return (
    <>
      {RUNS.map(({ y, name, cached, d }) => (
        <g key={name}>
          <Flow d={d} dashes={9} />
          <Panel x={48} y={y} w={240} h={96} />
          <Label x={66} y={y + 28} size={10}>
            {name}
          </Label>
          <rect
            x={66}
            y={y + 46}
            width={148}
            height={30}
            rx={6}
            {...(cached
              ? { "data-grow": "x", fill: "currentColor", stroke: "none", opacity: 0.85 }
              : { opacity: 0.7 })}
          />
          <g {...(cached && { className: "text-(--cover-bg)" })}>
            <Label x={140} y={y + 65} anchor="middle" size={9}>
              Prefix
            </Label>
          </g>
          <rect
            x={222}
            y={y + 46}
            width={48}
            height={30}
            rx={6}
            fill="currentColor"
            stroke="none"
            opacity={0.3}
          />
          <Label x={246} y={y + 65} anchor="middle" size={8}>
            New
          </Label>
        </g>
      ))}
      <Flow d="M140 150 V182" dashes={3} />
      <Head x={140} y={190} angle={90} />
      <Label x={156} y={173} size={8}>
        Reused
      </Label>
      <path
        d={RECEIPT}
        fill="currentColor"
        stroke="none"
        opacity={0.14}
        transform="translate(6 6)"
      />
      <path d={RECEIPT} className={SURFACE} />
      <Label x={400} y={72} size={10}>
        Usage
      </Label>
      <Label x={572} y={72} anchor="end" size={9}>
        Per run
      </Label>
      <path d="M380 88 H592" opacity={0.4} />
      {USAGE.map(({ name, w }, i) => (
        <g key={name}>
          <Label x={400} y={112 + i * 40} size={8}>
            {name}
          </Label>
          <rect
            x={400}
            y={120 + i * 40}
            width={172}
            height={8}
            rx={4}
            fill="currentColor"
            stroke="none"
            opacity={0.2}
          />
          <rect
            data-grow="x"
            style={delay(i)}
            x={400}
            y={120 + i * 40}
            width={w}
            height={8}
            rx={4}
            fill="currentColor"
            stroke="none"
            opacity={0.85}
          />
        </g>
      ))}
      <path d="M400 226 H572" strokeDasharray="5 5" opacity={0.6} />
      <Label x={400} y={256} size={11}>
        Total
      </Label>
      <rect
        x={508}
        y={241}
        width={64}
        height={20}
        rx={10}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <g className="text-(--cover-bg)">
        <Label x={540} y={255} anchor="middle" size={11}>
          $
        </Label>
      </g>
      <Label x={320} y={334} anchor="middle" size={11}>
        Pay for the prefix once
      </Label>
    </>
  );
}

const GUIDE_SHEET = "M52 44 H170 L188 62 V140 H52 Z";

const CHANGE_ROWS = [
  { sign: "-", w: 44 },
  { sign: "+", w: 60 },
  { sign: "+", w: 36 },
];

const CHECKS = [
  { name: "Types", state: "pass" },
  { name: "Lint", state: "pass" },
  { name: "Tests", state: "fail" },
  { name: "Review", state: "pending" },
] as const;

function Harness() {
  return (
    <>
      <path
        d={GUIDE_SHEET}
        fill="currentColor"
        stroke="none"
        opacity={0.14}
        transform="translate(6 6)"
      />
      <path d={GUIDE_SHEET} className={SURFACE} />
      <path d="M170 44 V62 H188" />
      <Label x={68} y={74} size={9}>
        Agents.md
      </Label>
      <path d="M68 92 H160 M68 106 H144 M68 120 H152" opacity={0.5} />
      <Flow d="M120 148 V176" dashes={3} />
      <Head x={120} y={185} angle={90} />
      <Panel x={52} y={188} w={136} h={100} solid />
      <g className="text-(--cover-bg)">
        <path d={sparkle(120, 226, 20)} fill="currentColor" />
        <Label x={120} y={270} anchor="middle" size={10}>
          Agent
        </Label>
      </g>
      <path d="M188 220 C220 220 208 108 232 108" opacity={0.6} />
      <Head x={238} y={108} />
      <Panel x={242} y={44} w={120} h={120} />
      <Label x={258} y={72} size={9}>
        Change
      </Label>
      <path d="M242 86 H362" opacity={0.4} />
      {CHANGE_ROWS.map(({ sign, w }, i) => {
        const y = 108 + i * 18;
        return (
          <g key={y} opacity={sign === "+" ? 1 : 0.5}>
            <path d={`M258 ${y} h8 ${sign === "+" ? "m-4 -4 v8" : ""}`} />
            <path data-grow="x" style={delay(i)} d={`M276 ${y} h${w}`} />
          </g>
        );
      })}
      <Arrow d="M362 108 H399" length={37} from={{ x: 362, y: 108 }} tip={{ x: 408, y: 108 }} />
      <Panel x={412} y={44} w={176} h={244} />
      <Label x={430} y={72} size={10}>
        Checks
      </Label>
      <path d="M412 86 H588" opacity={0.4} />
      {CHECKS.map(({ name, state }, i) => {
        const y = 116 + i * 46;
        return (
          <g key={name}>
            {state === "fail" && (
              <rect
                x={420}
                y={y - 19}
                width={160}
                height={38}
                rx={7}
                fill="currentColor"
                stroke="none"
                opacity={0.18}
              />
            )}
            {state === "pass" && (
              <g data-grow="y" style={delay(i)}>
                <circle cx={442} cy={y} r={10} fill="currentColor" stroke="none" opacity={0.85} />
                <path d={`M438 ${y} l3 3 l5 -6`} className="stroke-(--cover-bg)" />
              </g>
            )}
            {state === "fail" && (
              <>
                <circle cx={442} cy={y} r={10} className={SURFACE} />
                <path d={`M438 ${y - 4} l8 8 M446 ${y - 4} l-8 8`} />
              </>
            )}
            {state === "pending" && <circle cx={442} cy={y} r={10} strokeDasharray="4 4" />}
            <g opacity={state === "pending" ? 0.5 : 1}>
              <Label x={464} y={y + 4} size={10}>
                {name}
              </Label>
            </g>
          </g>
        );
      })}
      <Flow d="M412 208 C330 208 330 250 200 250" dashes={22} />
      <Head x={192} y={250} angle={180} />
      <Label x={300} y={270} anchor="middle" size={8}>
        Fix and retry
      </Label>
      <Label x={320} y={334} anchor="middle" size={11}>
        Steer, then check
      </Label>
    </>
  );
}

const COMPONENTS = [112, 84, 104, 70];

const DEADLINES = [
  { x: 96, name: "Aware", note: "Clock starts" },
  { x: 236, name: "24 h", note: "Early warning" },
  { x: 384, name: "72 h", note: "Notification" },
  { x: 544, name: "14 days", note: "After the fix" },
];

const SHIELD = "M320 98 L340 106 V122 C340 136 331 144 320 149 C309 144 300 136 300 122 V106 Z";

function Cube({ x, y }: Point) {
  return (
    <path
      d={`M${x} ${y - 8} L${x + 7} ${y - 4} V${y + 4} L${x} ${y + 8} L${x - 7} ${y + 4} V${y - 4} Z M${x - 7} ${y - 4} L${x} ${y} L${x + 7} ${y - 4} M${x} ${y} V${y + 8}`}
      strokeWidth={1.5}
    />
  );
}

function Resilience() {
  return (
    <>
      <Panel x={48} y={40} w={204} h={172} />
      <Label x={66} y={66} size={10}>
        SBOM
      </Label>
      <path d="M48 78 H252" opacity={0.4} />
      {COMPONENTS.map((w, i) => {
        const y = 98 + i * 30;
        const affected = i === 1;
        return (
          <g key={y}>
            {affected && (
              <rect
                data-grow="x"
                x={56}
                y={y - 14}
                width={188}
                height={28}
                rx={6}
                fill="currentColor"
                stroke="none"
                opacity={0.85}
              />
            )}
            <g {...(affected && { className: "text-(--cover-bg)" })}>
              <Cube x={74} y={y} />
              <path d={`M94 ${y} h${w}`} opacity={affected ? 1 : 0.5} />
              {affected && <path d={`M228 ${y - 6} v6 M228 ${y + 5} v0.1`} strokeWidth={2.5} />}
            </g>
          </g>
        );
      })}
      <Flow d="M252 124 H280" dashes={3} />
      <circle cx={326} cy={130} r={38} fill="currentColor" stroke="none" opacity={0.14} />
      <circle cx={320} cy={124} r={38} className={SURFACE} />
      <path d={SHIELD} />
      <path d="M320 112 V125 M320 134 v0.1" strokeWidth={2.5} />
      <Arrow d="M358 124 H387" length={29} from={{ x: 358, y: 124 }} tip={{ x: 396, y: 124 }} />
      <Panel x={400} y={40} w={192} h={172} />
      <Label x={418} y={66} size={10}>
        Report
      </Label>
      <path d="M400 78 H592" opacity={0.4} />
      {[
        { y: 102, w: 92 },
        { y: 128, w: 68 },
        { y: 154, w: 108 },
      ].map(({ y, w }, i) => (
        <g key={y}>
          <rect x={418} y={y - 6} width={12} height={12} rx={3} />
          <path data-grow="x" style={delay(i)} d={`M442 ${y} h${w}`} opacity={0.5} />
        </g>
      ))}
      <rect
        x={494}
        y={174}
        width={80}
        height={22}
        rx={11}
        fill="currentColor"
        stroke="none"
        opacity={0.85}
      />
      <g className="text-(--cover-bg)">
        <Label x={534} y={188.5} anchor="middle" size={8}>
          Submit
        </Label>
      </g>
      <path d="M96 262 H384" opacity={0.4} />
      <path d="M384 262 H544" strokeDasharray="5 5" opacity={0.6} />
      <path data-grow="x" d="M96 262 H236" strokeWidth={6} />
      {DEADLINES.map(({ x, name, note }, i) => (
        <g key={name}>
          <circle
            cx={x}
            cy={262}
            r={8}
            className={i < 2 ? "fill-current" : SURFACE}
            {...(i === 3 && { strokeDasharray: "4 4" })}
          />
          <Label x={x} y={296} anchor="middle" size={14}>
            {name}
          </Label>
          <g opacity={0.8}>
            <Label x={x} y={315} anchor="middle" size={8}>
              {note}
            </Label>
          </g>
        </g>
      ))}
    </>
  );
}

/** Motion that plays while the surrounding card is hovered or focused. */
const hover = cn(
  "motion-safe:group-intent:**:[[stroke-dasharray]]:animate-dash-flow",
  "motion-safe:group-intent:**:data-travel:animate-travel",
  "**:data-grow:transform-fill **:data-[grow=x]:origin-left **:data-[grow=y]:origin-bottom",
  "motion-safe:group-intent:**:data-[grow=x]:animate-grow-x motion-safe:group-intent:**:data-[grow=y]:animate-grow-y",
);

const art: Record<PostArtName, () => ReactNode> = {
  cells: Cells,
  journal: Journal,
  shedding: Shedding,
  postgres: Postgres,
  schema: Schema,
  retrieval: Retrieval,
  tree: Tree,
  frames: Frames,
  modules: Modules,
  canary: Canary,
  chain: Chain,
  review: Review,
  stateless: Stateless,
  bundler: Bundler,
  handshake: Handshake,
  evals: Evals,
  spans: Spans,
  sandbox: Sandbox,
  signals: Signals,
  webtools: Webtools,
  repack: Repack,
  harness: Harness,
  compiler: Compiler,
  meter: Meter,
  resilience: Resilience,
};

type PostArtProps = {
  name: PostArtName;
  className?: string;
};

export function PostArt({ name, className }: PostArtProps) {
  const Art = art[name];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 640 360"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-full", hover, className)}
    >
      <Art />
    </svg>
  );
}
