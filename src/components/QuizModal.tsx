import type { Lang, QuizQuestion } from '../types';
import { fmtNum, tr } from '../i18n/translations';
import type { DailyQuizUserState } from '../utils/quizLogic';

interface QuizModalProps {
  mode: 'greeting' | 'quiz';
  lang: Lang;
  questions: QuizQuestion[];
  quizState: DailyQuizUserState;
  vanished: boolean;
  onAcceptGreeting: () => void;
  onDismissGreeting: () => void;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onClose: () => void;
}

const OPTION_LETTERS: Record<Lang, readonly [string, string, string, string]> = {
  en: ['A', 'B', 'C', 'D'],
  bn: ['ক', 'খ', 'গ', 'ঘ'],
};

export function QuizModal({
  mode,
  lang,
  questions,
  quizState,
  vanished,
  onAcceptGreeting,
  onDismissGreeting,
  onSelectAnswer,
  onClose,
}: QuizModalProps) {
  if (mode === 'greeting') {
    return (
      <div
        className="qmodal-bk"
        id="quizGreetingModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quizGreetTitle"
      >
        <div className="c qmodal qmodal-greet">
          <div className="qg-glow" aria-hidden="true">
            ✨🎯
          </div>
          <h2 id="quizGreetTitle" className="qg-title">
            {tr(lang, 'quizGreeting')}
          </h2>
          <div className="f2" style={{ gap: 10, marginTop: 14 }}>
            <button type="button" id="quizYes" className="p" onClick={onAcceptGreeting}>
              ✔ {tr(lang, 'quizYes')}
            </button>
            <button type="button" id="quizNo" onClick={onDismissGreeting}>
              {tr(lang, 'quizNo')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const answeredCount = questions.filter((q) => typeof quizState.answered[q.id] === 'number').length;
  const letters = OPTION_LETTERS[lang];

  return (
    <div
      className="qmodal-bk"
      id="quizModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quizModalTitle"
    >
      <div className="c qmodal qmodal-quiz">
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'nowrap', gap: 10 }}
        >
          <b id="quizModalTitle" style={{ fontSize: 16, minWidth: 0 }}>
            {tr(lang, 'quizBtnTitle')}
          </b>
          <button
            type="button"
            id="quizCloseBtn"
            className="sm"
            style={{ flex: 'none' }}
            aria-label={tr(lang, 'cancel')}
            onClick={onClose}
          >
            ✖
          </button>
        </div>

        {vanished ? (
          <div className="qalert ok-alert" style={{ marginTop: 12 }}>
            ✅ {tr(lang, 'quizDone')} — {tr(lang, 'quizVanished')}
          </div>
        ) : (
          <div className="qz-list">
            {questions.map((q, idx) => {
              const chosen = quizState.answered[q.id];
              const hasAnswered = typeof chosen === 'number';
              const isCorrect = hasAnswered && chosen === q.ans;
              const qText = lang === 'bn' && q.qBn ? q.qBn : q.qEn;
              const opts = lang === 'bn' && q.optsBn?.length === 4 ? q.optsBn : q.optsEn;
              const exp = lang === 'bn' && q.expBn ? q.expBn : q.expEn;

              return (
                <div key={q.id} className="qz-card" data-quiz-idx={idx}>
                  <span className="qz-num">
                    {tr(lang, 'quizQPrefix')}
                    {fmtNum(idx + 1, lang)} ·{' '}
                    {q.cat === 'tape' ? tr(lang, 'quizTapeTag') : tr(lang, 'quizQualTag')}
                  </span>
                  <div className="qz-q">{qText}</div>

                  <div className="qz-opts">
                    {opts.map((optText, oi) => {
                      let cls = 'qz-opt';
                      if (hasAnswered) {
                        if (oi === q.ans) cls += ' right';
                        else if (oi === chosen) cls += ' wrong';
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          className={cls}
                          disabled={hasAnswered}
                          data-quiz-opt={`${idx}-${oi}`}
                          onClick={() => onSelectAnswer(q.id, oi)}
                        >
                          <span className="qz-let">{letters[oi]}</span>
                          <span className="qz-opt-txt">{optText}</span>
                        </button>
                      );
                    })}
                  </div>

                  {hasAnswered ? (
                    <div
                      className={`qalert ${isCorrect ? 'ok-alert' : 'bad-alert'}`}
                      role="alert"
                      data-quiz-feedback={idx}
                    >
                      {isCorrect ? (
                        <div>
                          <b>🎉 {tr(lang, 'quizPass')}</b>
                        </div>
                      ) : (
                        <div>
                          <b>⚠ {tr(lang, 'quizWrong')}</b> {tr(lang, 'quizRightAns')}:{' '}
                          <b>
                            {letters[q.ans]}. {opts[q.ans]}
                          </b>
                        </div>
                      )}
                      {exp ? (
                        <div className="m" style={{ marginTop: 4, color: 'inherit', opacity: 0.9 }}>
                          {exp}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {answeredCount === questions.length && questions.length > 0 ? (
              <div className="m" style={{ textAlign: 'center', marginTop: 4 }}>
                ⏱ {tr(lang, 'quizAutoHide')}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
