import { useEffect, useState } from 'react';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import QRCode from 'qrcode';
import { auth, db } from './firebase.js';
import { QUESTIONS, AGES } from './questions.js';

/* ---------- 계산 도우미 ---------- */
function avg(list) {
  if (list.length === 0) return 0;
  return list.reduce((a, b) => a + b, 0) / list.length;
}
function fmt1(n) {
  return (Math.round(n * 10) / 10).toFixed(1);
}
function rateText(count, capacity) {
  if (!capacity) return '-';
  return Math.round((count / capacity) * 100) + '%';
}
function todayText() {
  const d = new Date();
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}
function personAvg(r) {
  return avg(QUESTIONS.map((q) => r[q.id]));
}

/* ---------- 세로 막대그래프 ---------- */
function VBars({ items, max, unit = '' }) {
  return (
    <div className="vbars">
      {items.map((it) => {
        const h = max > 0 ? (it.value / max) * 100 : 0;
        return (
          <div className="vbar-col" key={it.label}>
            <div className="vbar-value">
              {it.text !== undefined ? it.text : it.value}
              {unit}
            </div>
            <div className="vbar-track">
              <div className="vbar" style={{ height: h + '%' }} />
            </div>
            <div className="vbar-label">{it.label}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- 로그인 화면 ---------- */
function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), pw);
    } catch (err) {
      setError('이메일 또는 비밀번호를 확인해 주세요.');
    }
  }

  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={handleLogin}>
        <h1>만족도 조사 관리</h1>
        <p className="muted">담당자만 들어올 수 있어요.</p>
        <label>담당자 이메일</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label>비밀번호</label>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {error && <div className="error-msg">{error}</div>}
        <button type="submit" className="btn primary full">로그인</button>
      </form>
    </div>
  );
}

/* ---------- 새 회차 만들기 ---------- */
function NewCohortForm({ onSaved, onCancel }) {
  const [org, setOrg] = useState('');
  const [course, setCourse] = useState('정리수납 교육');
  const [round, setRound] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [capacity, setCapacity] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!course.trim() || !round.trim() || !start || !end) {
      setError('별표(*) 칸을 모두 채워 주세요.');
      return;
    }
    setSaving(true);
    try {
      const ref = await addDoc(collection(db, 'cohorts'), {
        org: org.trim(),
        course: course.trim(),
        round: round.trim(),
        start,
        end,
        capacity: capacity ? Number(capacity) : 0,
        createdAt: serverTimestamp(),
      });
      onSaved(ref.id);
    } catch (err) {
      setError('저장하지 못했어요. (' + (err.code || '오류') + ')');
      setSaving(false);
    }
  }

  return (
    <div className="card form-card">
      <h2>새 회차 만들기</h2>
      <div className="form-grid">
        <div>
          <label>기관 이름</label>
          <input placeholder="예: 행복나눔복지관" value={org} onChange={(e) => setOrg(e.target.value)} />
        </div>
        <div>
          <label>과정명 <span className="req">*</span></label>
          <input value={course} onChange={(e) => setCourse(e.target.value)} />
        </div>
        <div>
          <label>회차 <span className="req">*</span></label>
          <input placeholder="예: 2026년 3기" value={round} onChange={(e) => setRound(e.target.value)} />
        </div>
        <div>
          <label>시작일 <span className="req">*</span></label>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label>종료일 <span className="req">*</span></label>
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <div>
          <label>정원(명)</label>
          <input type="number" min="0" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          <div className="hint">응답률 계산에 써요</div>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <div className="btn-row">
        <button className="btn primary" onClick={handleSave} disabled={saving}>저장</button>
        <button className="btn" onClick={onCancel}>취소</button>
      </div>
    </div>
  );
}

/* ---------- ① 링크·QR·카톡 ---------- */
function LinkTab({ cohort, count }) {
  const link = `${window.location.origin}/?c=${cohort.id}`;
  const kakao =
    `[${cohort.org || '우리 기관'}] ${cohort.course} 만족도 조사\n\n` +
    `${cohort.round} 교육에 함께해 주셔서 감사합니다.\n` +
    `더 좋은 교육을 위해 1분만 의견을 들려주세요.\n` +
    `(이름·전화번호는 묻지 않아요)\n\n` +
    `👉 ${link}`;
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState('');

  useEffect(() => {
    QRCode.toDataURL(link, { width: 260, margin: 1 }).then(setQr);
  }, [link]);

  async function copy(text, key) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(key);
    setTimeout(() => setCopied(''), 1500);
  }

  return (
    <div className="link-grid">
      <div>
        <div className="card">
          <h3>설문 링크</h3>
          <div className="link-box">{link}</div>
          <button className="btn primary" onClick={() => copy(link, 'link')}>
            {copied === 'link' ? '복사했어요 ✔' : '링크 복사'}
          </button>
        </div>
        <div className="card">
          <h3>카톡으로 보낼 문구</h3>
          <pre className="kakao-box">{kakao}</pre>
          <button className="btn primary" onClick={() => copy(kakao, 'kakao')}>
            {copied === 'kakao' ? '복사했어요 ✔' : '카톡 문구 복사'}
          </button>
        </div>
      </div>
      <div className="card qr-card">
        <h3>QR코드 (교육장에 붙이기)</h3>
        {qr && <img src={qr} alt="설문 QR코드" className="qr-img" />}
        <a
          className="btn primary"
          href={qr}
          download={`${cohort.course}_${cohort.round}_QR.png`}
        >
          QR 그림 내려받기
        </a>
        <p className="muted">
          지금까지 응답 {count}명 · 응답률 {rateText(count, cohort.capacity)}
        </p>
      </div>
    </div>
  );
}

/* ---------- ② 통계 ---------- */
function StatsTab({ cohort, responses }) {
  const n = responses.length;
  const allScores = [];
  responses.forEach((r) => QUESTIONS.forEach((q) => allScores.push(r[q.id])));
  const overall = avg(allScores);
  const q1Good = Math.round((responses.filter((r) => r.q1 >= 4).length / n) * 100);

  const qAvgItems = QUESTIONS.map((q) => {
    const a = avg(responses.map((r) => r[q.id]));
    return { label: q.short, value: a, text: fmt1(a) };
  });

  const ageItems = AGES.map((age) => {
    const group = responses.filter((r) => r.age === age);
    if (group.length === 0) return null;
    const a = avg(group.map(personAvg));
    return { label: `${age} (${group.length}명)`, value: a, text: fmt1(a) };
  }).filter(Boolean);

  function downloadCsv() {
    const head = ['응답일시', ...QUESTIONS.map((q) => q.short), '연령대', '참여 정도', '좋았던 점', '바라는 점'];
    const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = responses.map((r) => {
      const when = r.createdAt && r.createdAt.toDate ? r.createdAt.toDate().toLocaleString('ko-KR') : '';
      return [when, ...QUESTIONS.map((q) => r[q.id]), r.age, r.attend, r.good, r.wish].map(esc).join(',');
    });
    const csv = '﻿' + [head.map(esc).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cohort.course}_${cohort.round}_응답.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="stat-cards">
        <div className="card stat"><div className="stat-label">응답 수</div><div className="stat-num">{n}명</div></div>
        <div className="card stat"><div className="stat-label">응답률</div><div className="stat-num">{rateText(n, cohort.capacity)}</div></div>
        <div className="card stat"><div className="stat-label">전체 만족도 평균</div><div className="stat-num">{fmt1(overall)}점</div><div className="stat-sub">5점 만점</div></div>
        <div className="card stat"><div className="stat-label">교육 내용 만족(4~5점)</div><div className="stat-num">{q1Good}%</div></div>
      </div>

      <div className="card">
        <h3>문항별 평균 (5점 만점)</h3>
        <VBars items={qAvgItems} max={5} />
      </div>

      <div className="dist-grid">
        {QUESTIONS.map((q) => {
          const counts = [1, 2, 3, 4, 5].map((s) => responses.filter((r) => r[q.id] === s).length);
          const maxC = Math.max(...counts, 1);
          return (
            <div className="card dist-card" key={q.id}>
              <h4>{q.short} 평균 {fmt1(avg(responses.map((r) => r[q.id])))}</h4>
              <VBars
                items={counts.map((c, i) => ({ label: i + 1 + '점', value: c, text: c }))}
                max={maxC}
                unit="명"
              />
            </div>
          );
        })}
      </div>

      <div className="card">
        <h3>연령대별 평균</h3>
        <VBars items={ageItems} max={5} />
      </div>

      <button className="btn primary" onClick={downloadCsv}>엑셀(CSV) 내려받기</button>
    </div>
  );
}

/* ---------- ③ 주관식 ---------- */
function TextTab({ responses }) {
  const goods = responses.map((r) => r.good).filter((t) => t && t.trim());
  const wishes = responses.map((r) => r.wish).filter((t) => t && t.trim());
  return (
    <div className="text-grid">
      <div className="card">
        <h3>좋았던 점</h3>
        {goods.length === 0 ? <p className="muted">-</p> : (
          <ul className="text-list">{goods.map((t, i) => <li key={i}>{t}</li>)}</ul>
        )}
      </div>
      <div className="card">
        <h3>바라는 점</h3>
        {wishes.length === 0 ? <p className="muted">-</p> : (
          <ul className="text-list">{wishes.map((t, i) => <li key={i}>{t}</li>)}</ul>
        )}
      </div>
    </div>
  );
}

/* ---------- ④ 결과보고서 ---------- */
function ReportTab({ cohort, responses }) {
  const [opinion, setOpinion] = useState('');
  const [plan, setPlan] = useState('');
  const n = responses.length;
  const allScores = [];
  responses.forEach((r) => QUESTIONS.forEach((q) => allScores.push(r[q.id])));
  const overall = avg(allScores);
  const capText = cohort.capacity
    ? `${n}명 (정원 ${cohort.capacity}명, 응답률 ${rateText(n, cohort.capacity)})`
    : `${n}명`;
  const qRows = QUESTIONS.map((q) => {
    const list = responses.map((r) => r[q.id]);
    return {
      q,
      a: avg(list),
      top: Math.round((list.filter((v) => v >= 4).length / n) * 100),
    };
  });
  const goods = responses.map((r) => r.good).filter((t) => t && t.trim()).slice(0, 4);
  const wishes = responses.map((r) => r.wish).filter((t) => t && t.trim()).slice(0, 4);

  return (
    <div>
      <div className="report-guide no-print">
        <span>아래 두 칸에 의견을 쓰고 인쇄를 누른 뒤, 프린터를 PDF로 저장으로 고르면 보고서 파일이 만들어져요.</span>
        <button className="btn primary" onClick={() => window.print()}>인쇄 / PDF 저장</button>
      </div>

      <div className="report-paper">
        <h1 className="report-title">{cohort.course} 만족도 조사 결과보고</h1>
        <table className="report-table">
          <tbody>
            <tr><th>사업명</th><td>{cohort.course} ({cohort.round})</td></tr>
            <tr><th>기관</th><td>{cohort.org || '우리 기관'}</td></tr>
            <tr><th>교육 기간</th><td>{cohort.start} ~ {cohort.end}</td></tr>
            <tr><th>조사 방법</th><td>온라인 설문(카카오톡 링크), 익명</td></tr>
            <tr><th>응답 수</th><td>{capText}</td></tr>
            <tr><th>전체 만족도</th><td>{fmt1(overall)}점 / 5점</td></tr>
          </tbody>
        </table>

        <h2 className="report-h">1. 문항별 결과</h2>
        <div className="report-two">
          <table className="report-table small">
            <thead><tr><th>문항</th><th>평균</th><th>4~5점 비율</th></tr></thead>
            <tbody>
              {qRows.map((row) => (
                <tr key={row.q.id}><td>{row.q.short}</td><td>{fmt1(row.a)}</td><td>{row.top}%</td></tr>
              ))}
            </tbody>
          </table>
          <VBars items={qRows.map((row) => ({ label: row.q.short, value: row.a, text: fmt1(row.a) }))} max={5} />
        </div>

        <h2 className="report-h">2. 이용자 의견</h2>
        <div className="report-two">
          <div>
            <h4>좋았던 점</h4>
            {goods.length === 0 ? <p>-</p> : <ul>{goods.map((t, i) => <li key={i}>{t}</li>)}</ul>}
          </div>
          <div>
            <h4>바라는 점</h4>
            {wishes.length === 0 ? <p>-</p> : <ul>{wishes.map((t, i) => <li key={i}>{t}</li>)}</ul>}
          </div>
        </div>

        <h2 className="report-h">3. 담당자 의견</h2>
        <textarea
          className="report-text"
          placeholder="결과를 보고 느낀 점을 써 주세요."
          value={opinion}
          onChange={(e) => setOpinion(e.target.value)}
        />

        <h2 className="report-h">4. 개선 계획</h2>
        <textarea
          className="report-text"
          placeholder="다음 회차에 바꿀 점을 써 주세요."
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
        />

        <div className="report-sign">작성일 {todayText()} · 담당자 ____________ (인)</div>
      </div>
    </div>
  );
}

/* ---------- 관리 화면 전체 ---------- */
export default function Admin() {
  const [user, setUser] = useState(undefined);
  const [cohorts, setCohorts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [creating, setCreating] = useState(false);
  const [responses, setResponses] = useState([]);
  const [tab, setTab] = useState(1);
  const [loadError, setLoadError] = useState('');

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);

  async function loadCohorts(selectAfter) {
    try {
      const snap = await getDocs(query(collection(db, 'cohorts'), orderBy('createdAt', 'desc')));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setCohorts(list);
      if (selectAfter) setSelectedId(selectAfter);
      else if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    } catch (err) {
      setLoadError('회차를 불러오지 못했어요. (' + (err.code || '오류') + ')');
    }
  }

  useEffect(() => {
    if (user) loadCohorts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!user || !selectedId) return;
    setResponses([]);
    setLoadError('');
    getDocs(query(collection(db, 'responses'), where('cohortId', '==', selectedId)))
      .then((snap) => setResponses(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((err) => setLoadError('응답을 불러오지 못했어요. (' + (err.code || '오류') + ')'));
  }, [user, selectedId]);

  if (user === undefined) return <p className="center-msg">불러오는 중…</p>;
  if (!user) return <Login />;

  const cohort = cohorts.find((c) => c.id === selectedId);
  const emptyMsg = <div className="card empty">아직 응답이 없어요. ① 탭에서 링크를 카톡으로 보내 보세요.</div>;

  return (
    <div className="admin">
      <header className="admin-bar no-print">
        <div className="admin-title">정리수납 만족도 조사 관리</div>
        <div className="admin-user">
          <span>{user.email}</span>
          <button className="btn small light" onClick={() => signOut(auth)}>로그아웃</button>
        </div>
      </header>

      <div className="admin-body">
        <aside className="side no-print">
          <button className="btn primary full" onClick={() => setCreating(true)}>+ 새 회차 만들기</button>
          {cohorts.map((c) => (
            <button
              key={c.id}
              className={'cohort-card' + (c.id === selectedId && !creating ? ' active' : '')}
              onClick={() => { setSelectedId(c.id); setCreating(false); setTab(1); }}
            >
              <div className="cohort-course">{c.course}</div>
              <div className="cohort-sub">{c.round} · {c.start}</div>
            </button>
          ))}
        </aside>

        <main className="main">
          {loadError && <div className="error-msg no-print">{loadError}</div>}

          {creating ? (
            <NewCohortForm
              onSaved={(id) => { setCreating(false); setTab(1); loadCohorts(id); }}
              onCancel={() => setCreating(false)}
            />
          ) : !cohort ? (
            <div className="card empty">왼쪽에서 [+ 새 회차 만들기]를 눌러 회차를 만들어 주세요.</div>
          ) : (
            <>
              <div className="main-head no-print">
                <h2>{cohort.course} {cohort.round} · {cohort.start} ~ {cohort.end}</h2>
                <div className="tabs">
                  {['① 링크·QR·카톡', '② 통계', '③ 주관식', '④ 결과보고서'].map((t, i) => (
                    <button
                      key={t}
                      className={'tab' + (tab === i + 1 ? ' active' : '')}
                      onClick={() => setTab(i + 1)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {tab === 1 && <LinkTab cohort={cohort} count={responses.length} />}
              {tab === 2 && (responses.length === 0 ? emptyMsg : <StatsTab cohort={cohort} responses={responses} />)}
              {tab === 3 && (responses.length === 0 ? emptyMsg : <TextTab responses={responses} />)}
              {tab === 4 && (responses.length === 0 ? emptyMsg : <ReportTab cohort={cohort} responses={responses} />)}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
