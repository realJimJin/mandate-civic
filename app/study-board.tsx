import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  GraduationCap,
  Languages,
  Link2,
  MessageSquarePlus,
  X,
} from "lucide-react";
import { Chapter, Note, dollars, paid, stages, prompts } from "../lib/studies";

// An original line drawing for the study cover. The gate is illustrative.
export function Gate() {
  return (
    <svg
      className="ms-gate"
      viewBox="0 0 420 172"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
    >
      <circle
        cx="279"
        cy="74"
        r="63"
        fill="currentColor"
        stroke="none"
        opacity=".08"
      />
      <g strokeWidth="1.1" opacity=".4">
        <path d="M8 157h406M48 153V99h21V77h18v76m5 0V57h10V39h9v18h10v96m7 0V87h35v66m159 0V49h38v104m-32-104V39h26v10m-17-10V23m33 130V93h27v60m0-35h21v35M12 137h35m320-54h38M56 69h34m-73 38h21" />
        {Array.from({ length: 10 }, (_, n) => (
          <path key={n} d={`M98 ${64 + n * 9}h16m214 ${-8}h25`} />
        ))}
        {Array.from({ length: 6 }, (_, n) => (
          <path key={n} d={`M57 ${105 + n * 8}h23m54 0h21m220 0h16`} />
        ))}
      </g>
      <g strokeWidth="1.5">
        {[162, 294].map((x) => (
          <g key={x} transform={`translate(${x},0)`}>
            <path
              d="M-31 159V92h7v67M21 159V92h9v67M-36 91h71l7-10q-16 5-37-10H-7q-18 14-36 10z"
              fill="var(--ms-surface)"
            />
            <path d="M-35 87h70M-29 98h55m-51 5h50M0 104v8m0 19v7" />
            <rect
              x="-7"
              y="112"
              rx="6"
              width="14"
              height="18"
              fill="#c96440"
              stroke="none"
            />
            <path
              d="M-4 113h8m-8 16h8M0 114v14"
              stroke="#923e25"
              strokeWidth=".7"
            />
          </g>
        ))}
        <path
          d="M180 159V66h10v93m76 0V66h10v93M177 67h102l18-21q-26 14-62-12h-14q-38 25-62 12z"
          fill="var(--ms-surface)"
        />
        <path d="M165 53q26 8 58-15h10q33 23 58 15M170 59h116M173 62h110M190 72h76M190 87h76m-76 4h76M190 110q3-15 21-19m55 19q-3-15-21-19M180 151h10m76 0h10m-146 0h10m174 0h12M111 159h235m-196 5h150" />
        {Array.from({ length: 13 }, (_, n) => (
          <path
            key={n}
            d={`M${184 + 7 * n} 59l${(6 - n) * 2} ${-6 - Math.round(11 * (1 - Math.abs(6 - n) / 6))}`}
          />
        ))}
        <path d="M213 29h30l-6 7h-18zM198 78h61m-61 5h61" />
        <rect
          x="210"
          y="69"
          width="36"
          height="19"
          rx="1"
          fill="var(--ms-surface)"
        />
        <path d="M215 74h26v9h-26z" fill="currentColor" opacity=".6" />
      </g>
    </svg>
  );
}
export function LedgerGraphic({
  index,
  select,
}: {
  index: number;
  select: (idx: number) => void;
}) {
  return (
    <div className="ms-board">
      <div className="ms-illustration">
        <Gate />
        <div className="ms-data">
          <small>Boston Chinatown Neighborhood Center</small>
          <div className="ms-number">
            {index === 4 ? "Acorn Center" : dollars(stages[index][1])}
          </div>
          <span>
            {
              [
                "Requested for early education",
                "Set aside by Congress",
                "Committed by HUD",
                "In cumulative federal payments",
                "Improvements reported by BCNC",
              ][index]
            }
          </span>
        </div>
      </div>
      <div className="ms-steps">
        {stages.map(([label, v], idx) => (
          <button
            key={label}
            aria-pressed={idx === index}
            onClick={() => select(idx)}
          >
            <span>{label}</span>
            <strong>{dollars(v)}</strong>
            <span className="ms-rule">
              <span style={{ width: idx === 3 ? paid : "100%" }} />
            </span>
          </button>
        ))}
      </div>
      <div className="ms-caption">
        Payments reached {paid} of the obligation by Dec 19, 2026. Construction
        progress is a separate question.
      </div>
    </div>
  );
}
export function Quiz({
  index,
  done,
  onComplete,
}: {
  index: number;
  done: boolean;
  onComplete: () => void;
}) {
  const quiz = prompts[index];
  const [choice, pick] = useState<number | null>(done ? quiz.answer : null);
  const correct = choice === quiz.answer;
  return (
    <div className="ms-quiz">
      <small>
        <GraduationCap /> Check your reading
      </small>
      <h3>{quiz.question}</h3>
      {quiz.choices.map((item, i) => (
        <button
          key={item}
          onClick={() => {
            pick(i);
            if (quiz.answer === i) onComplete();
          }}
          aria-pressed={i === choice}
          className={choice === i ? (correct ? "ms-ok" : "ms-try") : ""}
        >
          <span>
            {choice === i ? (
              correct ? (
                <Check />
              ) : (
                <X />
              )
            ) : (
              String.fromCharCode(65 + i)
            )}
          </span>
          {item}
        </button>
      ))}
      <div aria-live="polite">
        {choice !== null && (
          <p>
            {correct ? (
              <>
                <strong>Correct. </strong>
                {quiz.why}
              </>
            ) : (
              <>Try again. {quiz.why}</>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
export function Body({
  chapter,
  index,
  original,
  annotate,
  language,
  setLanguage,
}: {
  chapter: Chapter;
  index: number;
  original: boolean;
  annotate?: (s: string) => void;
  language: number;
  setLanguage: (n: number) => void;
}) {
  const [quote, setQuote] = useState("");
  const prompt = prompts[index];
  return (
    <>
      <div className="ms-kicker">
        <small>
          Chapter {index + 1}
          {original && "  /  " + prompt.date}
        </small>
        {original && (
          <label className="ms-language">
            <Languages />
            <select
              aria-label="Chinese summary"
              value={language}
              onChange={(e) => setLanguage(Number(e.target.value))}
            >
              <option value="0">English</option>
              <option value="1">+ 简体中文</option>
              <option value="2">+ 繁體中文</option>
            </select>
            <ChevronDown />
          </label>
        )}
      </div>
      <h2>{chapter.title}</h2>
      <div
        className="ms-prose"
        onMouseUp={(e) => {
          const selection = window.getSelection();
          setQuote(
            selection?.anchorNode &&
              selection.focusNode &&
              e.currentTarget.contains(selection.anchorNode) &&
              e.currentTarget.contains(selection.focusNode)
              ? selection.toString().trim().slice(0, 360)
              : "",
          );
        }}
      >
        {chapter.body}
      </div>
      {quote && annotate && (
        <button
          className="ms-btn"
          onClick={() => {
            annotate(quote);
            setQuote("");
          }}
        >
          <MessageSquarePlus /> Annotate selection
        </button>
      )}
      {original && language > 0 && (
        <div className="ms-translation">
          <small>AI translation · Awaiting review</small>
          <div lang={language === 1 ? "zh-Hans" : "zh-Hant"}>
            {language === 1 ? prompt.zh : prompt.tw}
          </div>
        </div>
      )}
      {chapter.sources.length > 0 && (
        <div className="ms-cites">
          <small>
            <BookOpen />{" "}
            {original
              ? "Source records"
              : "Linked sources · Check before relying on them"}
          </small>
          {chapter.sources.map((s, i) => (
            <a key={i} target="_blank" rel="noreferrer" href={s.url}>
              <span>
                <strong>{s.name}</strong>
                <span>{new URL(s.url).hostname}</span>
              </span>
              <ArrowUpRight />
            </a>
          ))}
        </div>
      )}
    </>
  );
}
export function ResearchNote({ note }: { note: Note }) {
  return (
    <div className="ms-entry">
      <div className="ms-by">
        <strong>{note.author}</strong>
        <span>{note.kind}</span>
      </div>
      {note.quote && <blockquote>{note.quote}</blockquote>}
      <div className="ms-note-text">{note.body}</div>
      {note.url && (
        <a
          className="ms-external"
          href={note.url}
          rel="noreferrer"
          target="_blank"
        >
          <Link2 />
          {new URL(note.url).hostname}
          <ArrowUpRight />
        </a>
      )}
    </div>
  );
}
