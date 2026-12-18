import type { Lang, Person, Section, TeamKey } from '../types';
import { STATION_LABELS, SUB_STATION_LABELS } from '../data/initialData';
import { fmtNum, tr } from '../i18n/translations';
import { getInitial, isControllerPerson, shortName, teamDisplayName } from '../utils/qualityLogic';
import { PaletteVars } from './CommonBlocks';

interface LinesTabProps {
  section: Section;
  teamKey: TeamKey;
  lineIndex: number;
  lang: Lang;
  palette: PaletteVars;
  onOpenPerson: (id: string) => void;
}

const STATIONS_LAYOUT: Array<{
  id: string;
  x: number;
  y: number;
  col: string;
  no: number;
  slots: string[];
}> = [
  { id: 'in', x: 6, y: 34, col: '#5b9dff', no: 1, slots: ['in', 'in'] },
  { id: 'out', x: 126, y: 34, col: '#2fc4b2', no: 2, slots: ['out'] },
  { id: 'mea', x: 246, y: 34, col: '#8b7cf6', no: 3, slots: ['wb', 'hip'] },
  { id: 'lot', x: 246, y: 196, col: '#f0a45a', no: 4, slots: ['lot'] },
  { id: 'get', x: 126, y: 196, col: '#38bdf8', no: 5, slots: ['get'] },
  { id: 'ins', x: 6, y: 196, col: '#46c48a', no: 6, slots: ['ins'] },
];

export function LinesTab({
  section,
  teamKey,
  lineIndex,
  lang,
  palette,
  onOpenPerson,
}: LinesTabProps) {
  const team = section.teams[teamKey];
  const lineNo = team.lines[lineIndex] || team.lines[0];
  const bi = lang === 'bn' ? 1 : 0;
  const peopleAt = (po: string) => team.people.filter((p) => p.line === lineNo && p.post === po);
  const controllers = team.people.filter((p) => isControllerPerson(p));
  const lineNoPost = team.people.filter(
    (p) => p.line === lineNo && !p.post && !isControllerPerson(p),
  );
  const unassigned = team.people.filter((p) => !(p.line > 0) && !isControllerPerson(p));

  const renderChip = (
    p: Person | undefined,
    x: number,
    y: number,
    col: string,
    sub: string,
    key: string,
  ) => {
    if (!p) {
      return (
        <g key={key}>
          <rect
            x={x}
            y={y}
            width="96"
            height="38"
            rx="9"
            fill="none"
            stroke={palette.mut}
            strokeOpacity=".7"
            strokeDasharray="4 3"
          />
          <text x={x + 48} y={y + 23} fontSize="10" fill={palette.mut} textAnchor="middle">
            {tr(lang, 'vacant')}
            {sub ? ' · ' + sub : ''}
          </text>
        </g>
      );
    }

    return (
      <g
        key={key}
        style={{ cursor: 'pointer' }}
        onClick={() => onOpenPerson(p.id)}
        role="button"
        tabIndex={0}
        aria-label={p.n}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenPerson(p.id);
          }
        }}
      >
        <rect
          x={x}
          y={y}
          width="96"
          height="38"
          rx="9"
          fill={palette.o3}
          stroke={col}
          strokeOpacity=".6"
        />
        <circle cx={x + 16} cy={y + 19} r="11" fill={col} />
        <text
          x={x + 16}
          y={y + 23}
          fontSize="11"
          fontWeight="700"
          fill="#06142e"
          textAnchor="middle"
        >
          {getInitial(p.n)}
        </text>
        <text x={x + 32} y={sub ? y + 17 : y + 23} fontSize="10.5" fill={palette.tx}>
          {shortName(p.n).slice(0, 11)}
        </text>
        {sub ? (
          <text x={x + 32} y={y + 30} fontSize="8.5" fill={col}>
            {sub}
          </text>
        ) : null}
      </g>
    );
  };

  const renderArrow = (x1: number, y1: number, x2: number, y2: number, idx: number) => (
    <line
      key={idx}
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={palette.acc}
      strokeWidth="2"
      markerEnd="url(#ar)"
    />
  );

  return (
    <>
      <div className="c">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <b>
            {teamDisplayName(section, teamKey, lang)} — {tr(lang, 'line')} {fmtNum(lineNo, lang)}
          </b>
          {controllers.length ? (
            <div className="row" style={{ gap: 4 }}>
              {controllers.map((ctrlP) => (
                <button
                  key={ctrlP.id}
                  type="button"
                  className="chip on"
                  onClick={() => onOpenPerson(ctrlP.id)}
                >
                  🧑‍💼 {tr(lang, 'controller')}: {shortName(ctrlP.n)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <svg
          className="line-flow-svg"
          viewBox="0 0 360 322"
          width="100%"
          shapeRendering="geometricPrecision"
          textRendering="geometricPrecision"
          role="img"
          aria-label={`${tr(lang, 'line')} ${lineNo}`}
        >
          <defs>
            <marker
              id="ar"
              viewBox="0 0 8 8"
              refX="6"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M0 0L8 4L0 8z" fill={palette.acc} />
            </marker>
          </defs>

          {STATIONS_LAYOUT.map((st) => {
            const usedCounts: Record<string, number> = {};
            return (
              <g key={st.id}>
                <rect
                  x={st.x}
                  y={st.y}
                  width="108"
                  height="116"
                  rx="12"
                  fill={st.col}
                  fillOpacity=".1"
                  stroke={st.col}
                  strokeOpacity=".55"
                />
                <circle cx={st.x + 15} cy={st.y + 16} r="9" fill={st.col} />
                <text
                  x={st.x + 15}
                  y={st.y + 19.5}
                  fontSize="10"
                  fontWeight="700"
                  fill="#06142e"
                  textAnchor="middle"
                >
                  {fmtNum(st.no, lang)}
                </text>
                <text
                  x={st.x + 28}
                  y={st.y + 19.5}
                  fontSize={st.id === 'mea' ? '9.8' : '10.8'}
                  fontWeight="700"
                  fill={palette.tx}
                >
                  {STATION_LABELS[st.id][bi]}
                </text>

                {st.slots.map((po, j) => {
                  const slotIdx = usedCounts[po] || 0;
                  usedCounts[po] = slotIdx + 1;
                  const sub = SUB_STATION_LABELS[po] ? SUB_STATION_LABELS[po][bi] : '';
                  return renderChip(
                    peopleAt(po)[slotIdx],
                    st.x + 6,
                    st.y + 30 + j * 44,
                    st.col,
                    sub,
                    `${st.id}-${po}-${j}`,
                  );
                })}
              </g>
            );
          })}

          {renderArrow(114, 92, 124, 92, 1)}
          {renderArrow(234, 92, 244, 92, 2)}
          {renderArrow(300, 150, 300, 194, 3)}
          {renderArrow(244, 254, 234, 254, 4)}
          {renderArrow(124, 254, 114, 254, 5)}
        </svg>
        <div className="m">{tr(lang, 'flow')}</div>
      </div>

      {lineNoPost.length ? (
        <div className="c">
          <b>
            {tr(lang, 'line')} {fmtNum(lineNo, lang)} — {tr(lang, 'lineNoPost')} (
            {fmtNum(lineNoPost.length, lang)})
          </b>
          <div className="scr" style={{ flexWrap: 'wrap', gap: '6px 0' }}>
            {lineNoPost.map((p) => (
              <button
                key={p.id}
                type="button"
                className="sc"
                style={{ cursor: 'pointer' }}
                onClick={() => onOpenPerson(p.id)}
              >
                {p.n}
                {p.c ? ` (${p.c})` : ''}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {unassigned.length ? (
        <div className="c">
          <b>
            {tr(lang, 'unassigned')} ({fmtNum(unassigned.length, lang)})
          </b>
          <div className="scr" style={{ flexWrap: 'wrap', gap: '6px 0' }}>
            {unassigned.map((p) => (
              <button
                key={p.id}
                type="button"
                className="sc"
                style={{ cursor: 'pointer' }}
                onClick={() => onOpenPerson(p.id)}
              >
                {shortName(p.n)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
