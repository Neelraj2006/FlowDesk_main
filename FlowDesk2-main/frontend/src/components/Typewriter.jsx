import { useEffect, useState } from 'react';
const PHRASES = ['a Dentist', 'a Cardiologist', 'a Neurologist', 'an Oncologist', 'a General Physician', 'an Orthopedic Surgeon', 'a Dermatologist', 'a Pediatrician'];
export default function Typewriter() {
  const [i, setI] = useState(0); const [n, setN] = useState(0); const [del, setDel] = useState(false);
  useEffect(() => {
    const full = PHRASES[i]; let t;
    if (!del && n < full.length) t = setTimeout(() => setN(n + 1), 80);
    else if (!del) t = setTimeout(() => setDel(true), 1400);
    else if (n > 0) t = setTimeout(() => setN(n - 1), 40);
    else { setDel(false); setI((i + 1) % PHRASES.length); }
    return () => clearTimeout(t);
  }, [n, del, i]);
  return <span className="inline-block min-w-[11ch] text-left text-flow-blue cursor" aria-label={PHRASES[i]}>{PHRASES[i].slice(0, n)}</span>;
}
