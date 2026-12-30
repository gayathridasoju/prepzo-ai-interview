import React, { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const TOTAL = 5
const LANG = { English: 'en-IN', Hindi: 'hi-IN', Telugu: 'te-IN' }

const API_BASE = 'https://prepzo-ai-interview.onrender.com'

async function api(path, body) {
  const isFile = body instanceof FormData

  const res = await fetch(`${API_BASE}/api/${path}`, {
    method: 'POST',
    body: isFile ? body : JSON.stringify(body),
    headers: isFile
      ? {}
      : { 'Content-Type': 'application/json' }
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(
      typeof data.detail === 'string'
        ? data.detail
        : 'Request failed. Please try again.'
    )
  }

  return data.text
}

function App() {
  const [form, setForm] = useState({ type: 'HR', level: 'Entry-level', role: '', language: 'English', resume: '' })
  const [mode, setMode] = useState('audio')
  const [history, setHistory] = useState([])
  const [q, setQ] = useState('')
  const [answer, setAnswer] = useState('')
  const [report, setReport] = useState('')
  const [clip, setClip] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const recorder = useRef(null), speech = useRef(null)

  const set = k => e => setForm({ ...form, [k]: e.target.value })
  const run = async fn => {
    setBusy(true); setMsg('Working…')
    try { await fn(); setMsg('') } catch (e) { setMsg(e.message) }
    setBusy(false)
  }
  const say = text => {
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text); u.lang = LANG[form.language]; speechSynthesis.speak(u)
  }
  const stopRecording = () => {
    const r = recorder.current
    if (r && r.state !== 'inactive') { r.stop(); r.stream.getTracks().forEach(t => t.stop()) }
  }
  const startRecording = async () => {
    stopRecording()
    if (!mode) return
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === 'video' })
    const r = new MediaRecorder(stream), parts = []
    r.ondataavailable = e => parts.push(e.data)
    r.onstop = () => setClip({ url: URL.createObjectURL(new Blob(parts, { type: r.mimeType })), ext: r.mimeType.includes('mp4') ? 'mp4' : 'webm', video: mode === 'video' })
    r.start(1000); recorder.current = r
  }
  const start = () => run(async () => {
    setClip(null)
    await startRecording()
    try { const text = await api('question', { ...form, history: [] }); setQ(text); say(text) }
    catch (e) { stopRecording(); throw e }
  })
  const submit = () => run(async () => {
    speech.current?.stop()
    if (!answer.trim()) throw new Error('Type or speak an answer first.')
    const next = [...history, { q, a: answer.trim() }]
    const done = next.length === TOTAL
    const text = await api(done ? 'report' : 'question', { ...form, history: next })
    setHistory(next); setAnswer('')
    if (done) { stopRecording(); setReport(text); setQ('') } else { setQ(text); say(text) }
  })
  const listen = () => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!R) return setMsg('Voice input needs a browser with speech recognition, such as Chrome.')
    speech.current?.stop(); speechSynthesis.cancel()
    const r = new R(); r.lang = LANG[form.language]; r.continuous = true
    r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) setAnswer(a => a + e.results[i][0].transcript + ' ') }
    r.onerror = e => setMsg('Voice input error: ' + e.error)
    r.start(); speech.current = r
  }
  const upload = e => {
    const file = e.target.files[0]
    if (!file) return
    const data = new FormData(); data.append('file', file)
    run(async () => { const text = await api('resume', data); setForm(f => ({ ...f, resume: text })) })
  }
  const select = (label, k, options) => <label>{label}<select value={form[k]} onChange={set(k)}>{options.map(o => <option key={o}>{o}</option>)}</select></label>

  return <main>
    <h1>AI Interviewer</h1>
    {!q && !report && <>
      {select('Interview type', 'type', ['HR', 'Technical', 'Sales', 'Managerial', 'Academic'])}
      {select('Level', 'level', ['Entry-level', 'Intermediate', 'Senior'])}
      {select('Language', 'language', Object.keys(LANG))}
      <label>Job role<input value={form.role} onChange={set('role')} /></label>
      <label>Resume PDF (optional)<input type="file" accept=".pdf" onChange={upload} /></label>
      <label>Resume text<textarea rows="5" value={form.resume} onChange={set('resume')} /></label>
      <label>Recording<select value={mode} onChange={e => setMode(e.target.value)}><option value="">Off</option><option value="audio">Audio</option><option value="video">Video and audio</option></select></label>
      <button disabled={busy} onClick={start}>Start interview</button>
    </>}
    {q && <>
      <p>Question {history.length + 1} of {TOTAL}</p><h2>{q}</h2>
      <textarea rows="6" aria-label="Your answer" value={answer} onChange={e => setAnswer(e.target.value)} />
      <button disabled={busy} onClick={submit}>Submit answer</button>
      <button onClick={listen}>Speak answer</button>
      <button onClick={() => speech.current?.stop()}>Stop speaking</button>
      <button onClick={() => say(q)}>Repeat question</button>
    </>}
    {report && <><pre>{report}</pre><button onClick={() => window.print()}>Save report as PDF</button><button onClick={() => location.reload()}>New interview</button></>}
    {report && clip && <>
      {clip.video ? <video controls src={clip.url} /> : <audio controls src={clip.url} />}
      <a href={clip.url} download={'interview.' + clip.ext}>Download recording</a>
    </>}
    <p role="status">{msg}</p>
  </main>
}

createRoot(document.getElementById('root')).render(<App />)
