# FlowDesk API
All responses: `{ ok: true, data }` or `{ ok: false, error }`. Auth is an httpOnly cookie set by login/register.

| Area | Method & path | Who |
|---|---|---|
| Auth | POST /api/auth/register, /login, /logout; GET /api/auth/me | public / any |
| Search | GET /api/doctors?q&specialty&location&minRating&maxFee&minExp&verified; GET /api/doctors/specialties; GET /api/doctors/:id; GET /api/doctors/:id/slots?date=YYYY-MM-DD | public |
| Clinics | POST /api/clinics/register; GET /api/clinics/:id (approved only) | public |
| Booking | POST /api/appointments `{slotId,patientName,phone,email}` (guest or patient) | public |
| Patient | GET /api/appointments/mine; POST /:id/cancel; POST /:id/reschedule `{slotId}` | patient |
| Clinic | GET /api/clinic/dashboard, /profile, /doctors, /appointments?doctorId&date; PUT /profile; POST/PUT/DELETE /doctors(/:id); GET/PUT /doctors/:id/availability; POST/DELETE /doctors/:id/unavailable; PATCH /appointments/:id `{status}`; POST /appointments/:id/reschedule | clinic |
| Admin | GET /api/admin/stats, /clinics, /clinics/:id, /doctors, /patients, /appointments; POST /clinics/:id/approve, /reject `{reason}`, /account `{status}`; POST /doctors/:id/verify; DELETE /doctors/:id; PATCH /patients/:id; POST/PUT/DELETE /specialties | admin |
| AI | POST /api/ai/discover `{message}`; POST /api/ai/assistant `{message,clinicId?}`; POST /api/ai/clinic-summary (clinic) | public / clinic |

Booking conflicts return HTTP 409. Statuses: appointments pending/confirmed/completed/cancelled; clinics pending/approved/rejected.
