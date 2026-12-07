// Question card: what an agent asks the team, one question per page, answered with a tap.
import * as React from 'react';
import { Button } from '../../../src/base/button';
import { ChatQuestion } from '../../../src/chat/chat-question';
import { Row, Section } from '../../parts';
import { QUESTION, TWO_QUESTIONS, ago } from './fixtures';

export function QuestionPage() {
  const [question, setQuestion] = React.useState(TWO_QUESTIONS);
  const [busy, setBusy] = React.useState<'answer' | null>(null);
  return (
    <Section title="Question card" layer="chat">
      <Row label="Try it">
        <div className="grid w-full max-w-md gap-2">
          <ChatQuestion question={question} busy={busy} onDismiss={() => setQuestion({ ...question, status: 'cancelled', answeredBy: 'Murillo', answeredAt: new Date().toISOString() })}
            onAnswer={(answers, message) => { setBusy('answer'); setTimeout(() => { setBusy(null); setQuestion({ ...question, status: 'answered', answers, message, answeredBy: 'Murillo', answeredAt: new Date().toISOString() }); }, 700); }} />
          {question.status !== 'pending' && <Button size="sm" variant="outline" className="w-fit" onClick={() => setQuestion(TWO_QUESTIONS)}>Ask again</Button>}
        </div>
      </Row>
      <Row label="Several waiting">
        {/* Each folds on its own: here the first is folded to its line, the second open. */}
        <div className="grid w-full max-w-md gap-2">
          <ChatQuestion question={TWO_QUESTIONS} defaultCollapsed onAnswer={() => undefined} onDismiss={() => undefined} />
          <ChatQuestion question={QUESTION} onAnswer={() => undefined} onDismiss={() => undefined} />
        </div>
      </Row>
      <Row label="One question"><ChatQuestion className="w-full max-w-md" question={QUESTION} onAnswer={() => undefined} onDismiss={() => undefined} /></Row>
      <Row label="Failed"><ChatQuestion className="w-full max-w-md" question={TWO_QUESTIONS} error="Couldn’t send the answer: the server did not answer." onRetry={() => undefined} onAnswer={() => undefined} onDismiss={() => undefined} /></Row>
      <Row label="Answered">
        <ChatQuestion className="w-full max-w-md" question={{ ...TWO_QUESTIONS, status: 'answered', answers: { 'Deploy now?': 'Yes', 'Which region?': 'eu-west-1' }, message: 'Use the managed one.', answeredBy: 'Murillo', answeredAt: ago(30) }} onAnswer={() => undefined} onDismiss={() => undefined} />
      </Row>
      <Row label="Dismissed"><ChatQuestion className="w-full max-w-md" question={{ ...QUESTION, status: 'cancelled', answeredBy: 'Murillo', answeredAt: ago(5) }} onAnswer={() => undefined} onDismiss={() => undefined} /></Row>
    </Section>
  );
}
