# OnSite

Professional QR + location attendance system built by **WebGraphz**.

Employees scan a location-linked QR code. Attendance is marked only when the device GPS is inside the radius of that QR location. Admins manage employees, attendance, locations, salary, and regularization approvals.

Employees can request attendance regularization for a missed or incorrect punch. The attendance record changes only after an admin approves the request.

## Theme

Green, black, and white. App logo is the WebGraphz mark.

## Run

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000)

## Render demo

This is enough for a demo. Use the Free plan.

1. Open [Render](https://dashboard.render.com) and click **New > Web Service**.
2. Connect GitHub and select `Mahammadansar/Onsite`.
3. Use branch `main`, runtime **Node**, build command `npm install`, start command `npm start`.
4. Choose the **Free** plan.
5. Set Health Check Path to `/api/health`.
6. Add environment variable `JWT_SECRET` with a long random value.
7. Deploy, then open the `onrender.com` URL.

The free service sleeps after 15 minutes of no traffic, and the next visit can take about a minute. Demo data resets when the service restarts or redeploys. After the first admin login, open **Locations & QR** and save the office GPS before testing a punch.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@webgraphz.com | admin123 |
| Employee | employee@webgraphz.com | emp123 |

Other employees: `aisha@webgraphz.com`, `omar@webgraphz.com`, `sara@webgraphz.com` — password `emp123`.

## First-time location setup

1. Sign in as admin.
2. Open **Locations & QR**.
3. Click **Use my current location** so the office GPS is saved.
4. Print or display the QR code.
5. Sign in as an employee on a phone (or another browser), allow camera and location, then scan.

Attendance is accepted only when the scanned QR belongs to a location and the employee is inside that location radius.

If the phone has no network, the scan and GPS are saved offline with the original punch time. When the connection returns, OnSite syncs those punches automatically. Offline punches older than 18 hours need a regularization request.
