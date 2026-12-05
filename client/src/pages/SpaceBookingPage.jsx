import { useState } from 'react';

const spaces = ['Quiet Study Room', 'Group Study Room', 'Reading Lounge', 'Research Desk'];

export default function SpaceBookingPage() {
  const [form, setForm] = useState({ space: '', date: '', startTime: '', endTime: '' });
  const [message, setMessage] = useState('');

  function update(event) {
    setMessage('');
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function submit(event) {
    event.preventDefault();
    if (form.endTime <= form.startTime) {
      setMessage('End time must be later than start time.');
      return;
    }
    // The current NestJS API has no space-booking endpoint or booking table.
    setMessage('Your booking details are valid. This Week 6 form currently validates details locally; API submission is not part of this hooks exercise.');
  }

  return (
    <main className="page-container auth-page">
      <section className="auth-card booking-card">
        <span className="eyebrow">MAKE SPACE FOR FOCUS</span>
        <h1>Reserve a library space.</h1>
        <p className="auth-intro">Choose a space and the time you would like to use it.</p>
        <form className="stacked-form" onSubmit={submit}>
          <label>Library space
            <select name="space" required value={form.space} onChange={update}>
              <option value="">Choose a space</option>
              {spaces.map((space) => <option key={space} value={space}>{space}</option>)}
            </select>
          </label>
          <label>Date<input name="date" type="date" min={new Date().toISOString().slice(0, 10)} required value={form.date} onChange={update} /></label>
          <div className="time-fields">
            <label>Start time<input name="startTime" type="time" required value={form.startTime} onChange={update} /></label>
            <label>End time<input name="endTime" type="time" required value={form.endTime} onChange={update} /></label>
          </div>
          {message && <p className={form.endTime && form.endTime <= form.startTime ? 'form-error' : 'form-notice'} role="status">{message}</p>}
          <button className="button button-dark" type="submit">Review booking details</button>
        </form>
        <p className="booking-disclaimer">This Week 6 controlled-form exercise validates the selected space and time locally. It does not submit a booking request to the Week 5 API.</p>
      </section>
    </main>
  );
}
