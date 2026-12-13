import { useEffect, useState } from 'react';
import { doc, getDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase.js';
import { QUESTIONS, SCALE, AGES, ATTENDS } from './questions.js';

export default function Survey() {
  const cohortId = new URLSearchParams(window.location.search).get('c');
  const [status, setStatus] = useState('loading'); // loading | notfound | form | done
  const [cohort, setCohort] = useState(null);
  const [answers, setAnswers] = useState({});
  const [age, setAge] = useState('');
  const [attend, setAttend] = useState('');
  const [good, setGood] = useState('');
  const [wish, setWish] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!cohortId) {
      setStatus('notfound');
      return;
    }
    getDoc(doc(db, 'cohorts', cohortId))
      .then((snap) => {
        if (!snap.exists()) {
          setStatus('notfound');
          return;
        }
        setCohort(snap.data());
        if (localStorage.getItem('done_' + cohortId)) {
          setStatus('done');
        } else {
          setStatus('form');
        }
      })
      .catch(() => setStatus('notfound'));
  }, [cohortId]);

  async function handleSubmit() {
    const allScored = QUESTIONS.every((q) => answers[q.id]);
    if (!allScored || !age || !attend) {
      setError('별표(*) 문항에 모두 답해 주세요.');
      return;
    }
    setError('');
    setSending(true);
    try {
      const data = { cohortId };
      QUESTIONS.forEach((q) => {
        data[q.id] = answers[q.id];
      });
      data.age = age;
      data.attend = attend;
      data.good = good.slice(0, 200);
      data.wish = wish.slice(0, 200);
      data.createdAt = serverTimestamp();
      await addDoc(collection(db, 'responses'), data);
      localStorage.setItem('done_' + cohortId, '1');
      setStatus('done');
      window.scrollTo(0, 0);
    } catch (e) {
      setError('보내지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      setSending(false);
    }
  }

  if (status === 'loading') {
    return <div className="survey-wrap"><p className="center-msg">불러오는 중…</p></div>;
  }

  if (status === 'notfound') {
    return (
      <div className="survey-wrap">
        <div className="card message-card">
          <h2>설문을 찾을 수 없어요</h2>
          <p>받으신 링크가 맞는지 담당자에게 확인해 주세요.</p>
        </div>
      </div>
    );
  }

  if (status === 'done') {
    return (
      <div className="survey-wrap">
        <div className="card message-card">
          <div className="thanks-icon">🙏</div>
          <h2>응답해 주셔서 감사합니다</h2>
          <p>보내 주신 의견은 더 좋은 교육을 만드는 데 소중히 쓰겠습니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="survey-wrap">
      <header className="survey-head">
        <div className="survey-org">{cohort.org || '우리 기관'}</div>
        <h1>{cohort.course} 만족도 조사</h1>
        <div className="survey-period">
          {cohort.round} · {cohort.start} ~ {cohort.end}
        </div>
      </header>

      <div className="notice">
        이름·전화번호는 묻지 않아요(익명). 응답은 교육을 좋게 만드는 데만 쓰고, 사업이 끝나면 1년 뒤
        지웁니다. 1분이면 끝나요.
      </div>

      {QUESTIONS.map((q, i) => (
        <div className="card q-card" key={q.id}>
          <div className="q-title">
            {i + 1}. {q.text} <span className="req">*</span>
          </div>
          <div className="scale-row">
            {SCALE.map((label, idx) => {
              const value = idx + 1;
              return (
                <button
                  type="button"
                  key={value}
                  className={'scale-btn' + (answers[q.id] === value ? ' selected' : '')}
                  onClick={() => setAnswers({ ...answers, [q.id]: value })}
                >
                  <span className="scale-num">{value}</span>
                  <span className="scale-label">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="card q-card">
        <div className="q-title">
          7. 연령대를 골라 주세요. <span className="req">*</span>
        </div>
        <div className="pill-row">
          {AGES.map((a) => (
            <button
              type="button"
              key={a}
              className={'pill' + (age === a ? ' selected' : '')}
              onClick={() => setAge(a)}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div className="card q-card">
        <div className="q-title">
          8. 교육에 얼마나 참여하셨나요? <span className="req">*</span>
        </div>
        <div className="pill-row">
          {ATTENDS.map((a) => (
            <button
              type="button"
              key={a}
              className={'pill' + (attend === a ? ' selected' : '')}
              onClick={() => setAttend(a)}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div className="card q-card">
        <div className="q-title">9. 좋았던 점을 자유롭게 써 주세요.</div>
        <textarea
          maxLength={200}
          placeholder="200자까지"
          value={good}
          onChange={(e) => setGood(e.target.value)}
        />
      </div>

      <div className="card q-card">
        <div className="q-title">10. 바라는 점이나 아쉬웠던 점을 써 주세요.</div>
        <textarea
          maxLength={200}
          placeholder="200자까지"
          value={wish}
          onChange={(e) => setWish(e.target.value)}
        />
      </div>

      {error && <div className="error-msg">{error}</div>}

      <button type="button" className="submit-btn" onClick={handleSubmit} disabled={sending}>
        {sending ? '보내는 중…' : '제출하기'}
      </button>
    </div>
  );
}
