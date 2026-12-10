import { useParams, Link } from 'react-router-dom';
const PAGES = {
  about: ['About FlowDesk', 'FlowDesk is a healthcare discovery and workflow platform: patients find doctors and book visits, and clinics manage doctors, schedules and appointments in one place. This is a hackathon prototype and every doctor, clinic and review shown is fictional demonstration data.'],
  contact: ['Contact', 'This prototype has no live support team. Set your own contact details in frontend/src/pages/Info.jsx before a public launch.'],
  support: ['Patient support', 'To book: search for a doctor, open their profile, choose Book appointment, pick a date and time, and confirm. You can book as a guest or create an account to reschedule and cancel. For urgent medical problems contact local emergency services; FlowDesk is not for emergencies.'],
  privacy: ['Privacy policy', 'Prototype notice: this demo stores the details you enter (name, email, phone, appointments) in its database. AI features, when enabled, send only your typed question with emails and phone numbers removed to the AI provider. This text is a placeholder and has not been reviewed by a lawyer; FlowDesk makes no claim of compliance with any healthcare regulation.'],
  terms: ['Terms and conditions', 'Prototype notice: FlowDesk is a demonstration. Demo doctors are not real. AI responses are informational only and are not medical advice. Replace this placeholder with reviewed terms before real use.']
};
export default function Info() {
  const { slug } = useParams(); const p = PAGES[slug];
  return (<div className="mx-auto max-w-2xl px-4 py-14"><h1 className="text-3xl font-extrabold">{p ? p[0] : 'Page not found'}</h1><p className="mt-4 text-navy/80">{p ? p[1] : 'That page does not exist.'}</p><Link to="/" className="btn-primary mt-6">Back to home</Link></div>);
}
