<h1>Join – Web-Based Project Management Application</h1>

<p><strong>Join</strong> is a web-based multi-page application (MPA) for task and project management, inspired by tools like <em>Trello</em> and <em>Jira</em>. It allows users to create, organize, and manage tasks within a structured board system. The application is built entirely with <strong>HTML</strong>, <strong>CSS</strong>, and <strong>JavaScript</strong>, and uses the <strong>Firebase Realtime Database</strong> as its backend service.</p>

<hr>

<h2>✨ Features</h2>
<ul>
  <li>Welcome screen with role selection, member login and registration</li>
  <li>Stakeholder request pages display the live daily quota and show the manual-review page when the limit is reached.</li>
  <li>Task management with five status columns. New tasks start in Triage and can be moved to To Do, In Progress, Awaiting Feedback or Done.</li>
  <li>Drag-and-drop functionality for tasks</li>
  <li>Contact management</li>
  <li>Responsive UI for desktop and mobile</li>
  <li>Firebase integration for persistent data storage</li>
  <li>Multi-page architecture without frameworks</li>
</ul>

<hr>

<h2>📁 Project Structure</h2>

<pre>
/join
│
├── assets/               # Images, icons, logos
├── css/                  # Stylesheets
├── js/                   # JavaScript modules
├── assets/templates/     # HTML templates for MPA
│
├── index.html            # Welcome and role selection (entry point)
├── login.html            # Member and guest login
├── register.html         # Registration page
├── summary.html          # Dashboard
├── board.html            # Task board
├── contacts.html         # Contact management
├── legal_notice.html     # Legal Notice
├── privacy_policy.html   # Privacy Police
│
├── script.js             # Global js file
│
├── style.css             # Global cs file
│
├── LICENSE               # License
└── README.md
</pre>

<hr>

<h2>🛠️ Technologies Used</h2>
<ul>
  <li><strong>HTML5</strong> — Application structure</li>
  <li><strong>CSS3</strong> — Layout, responsive design, UI components</li>
  <li><strong>JavaScript (ES6)</strong> — Logic, rendering, routing, Firebase communication</li>
  <li><strong>Firebase Realtime Database</strong> — Cloud-based data storage</li>
  <li><strong>Firebase Authentication</strong> (optional)</li>
</ul>

<hr>

<h2>🔥 Firebase Configuration</h2>

<h3>1. Create a Firebase Project</h3>
<ol>
  <li>Go to <a href="https://console.firebase.google.com" target="_blank">https://console.firebase.google.com</a></li>
  <li>Create a new project</li>
  <li>Enable the Realtime Database</li>
  <li>(Optional) Enable Authentication</li>
  <li>Add a Web App and copy the Firebase configuration</li>
</ol>

<h3>2. Integrate Firebase into Join</h3>

<p>Create a file <code>firebase.js</code> inside the <code>/js/</code> directory:</p>

<pre>
<code>
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();
</code>
</pre>

<hr>

<h2>💻 Installation & Local Setup</h2>

<h3>Requirements</h3>
<ul>
  <li>A modern browser (Chrome, Firefox, Edge)</li>
  <li>Optional: a local web server (e.g., VS Code Live Server)</li>
</ul>

<h3>Steps</h3>
<ol>
  <li>Clone the repository:
    <pre><code>git clone https://github.com/4ergert/join.git</code></pre>
  </li>

  <li>Navigate into the project folder:
    <pre><code>cd join</code></pre>
  </li>

  <li>Start a local server (recommended):
    <p>Using VS Code: <strong>Right-click → "Open with Live Server"</strong></p>
    <p>Or using Python:</p>
    <pre><code>python3 -m http.server</code></pre>
  </li>

  <li>Open in your browser:
    <pre><code>http://localhost:5500</code></pre>
  </li>
</ol>

<p><strong>Note:</strong> Firebase requires <code>http://</code> or <code>https://</code>.  
Running the app via <code>file://</code> will not work.</p>

<hr>

<h2>📌 Usage</h2>
<ul>
  <li>The application starts at <code>index.html</code>. Select "Member log in" for the login page and logo intro, or "Create a request" for the stakeholder welcome page and request form.</li>
  <li>After logging in, you are redirected to the dashboard (<code>summary.html</code>).</li>
  <li>The sidebar allows navigation to the board, contacts, add task and settings.</li>
  <li>Tasks can be created, edited, deleted, and moved via drag-and-drop.</li>
</ul>

<hr>

<h2>n8n request form</h2>
<p>The request form trims the email address before validation and sends it in lowercase. It requires one @, nonempty domain labels and a final suffix of at least two letters. Internal spaces are not allowed.</p>
<p>The form sends requests to the configured n8n Cloud production webhook, including when Join runs locally. The <code>join-webhook</code> workflow forwards the structured fields directly to <code>Join - Issue Collector &amp; Status Notifications</code>, without sending them through email. The collector validates the fields and stores the request in its internal <code>join_form_requests</code> data table before confirming receipt. A successful response confirms storage, not ticket creation. The address is not verified.</p>
<p>The table stores the name, email, subject and message. Its <code>status</code> is <code>pending</code> until processing finishes, <code>completed</code> after a ticket is created, or <code>manual</code> when the limit is reached or a handled processing error occurs. Review both <code>pending</code> and <code>manual</code> rows; an unexpected failure can leave a row pending. The <code>executionId</code> identifies the corresponding n8n execution and the possible Firebase task ID (<code>n8n-&lt;executionId&gt;</code>), which should be checked before manually creating a replacement. Rows remain until manually deleted. Direct emails continue through IMAP and do not enter this table.</p>
<p><code>n8n/join_webhook.json</code> and <code>n8n/issue_collector_main.json</code> are sanitized workflow exports without credentials; importing them does not update the cloud workflows. On another instance, configure the webhook URLs and origin, select both data tables and the required credentials, and replace the placeholder mailbox address. The published webhook must allow the website's origin.</p>
<p>The published <code>Join - Daily Quota</code> workflow exposes a read-only <code>GET /webhook/join-daily-quota</code> endpoint returning <code>{ "used": 0, "limit": 10 }</code>. It reads today's row from the issue collector's <code>daily_ticket_quota</code> table using the Europe/Berlin date, returning zero when there is no row. The count is incremented during request processing, before AI classification, so it can include requests that do not produce a ticket. A form submission appears in the count only once its processing reaches the quota update.</p>
<p><code>n8n/daily_quota.json</code> is a local copy of that workflow. On another n8n instance, select the issue collector's quota table after importing it; do not publish a second workflow with the same webhook path on the existing instance.</p>
<p>Both stakeholder pages fetch the count on opening, every five minutes while visible, and when returning to the tab. At the limit the visitor is redirected to the manual-review page; when the quota resets, that page redirects back. Requests can still be submitted when the limit is reached or the counter is unavailable. Each lookup runs an n8n workflow execution and counts against the instance's execution allowance. The public endpoint returns only the count and limit and must allow the website's origin via CORS.</p>
<p>Run the focused tests with <code>node --test tests/stakeholder.test.cjs tests/form-intake.test.cjs</code>.</p>
<p>For an isolated local test, temporarily change the webhook URL in <code>js/pages/request.js</code> to <code>http://localhost:5678/webhook-test/stakeholder-request</code> and restore the cloud URL afterwards:</p>
<ol>
  <li>Open your local n8n editor at <code>http://localhost:5678</code>. In a new workflow, choose <strong>Import from File</strong> and select <code>n8n/stakeholder_request_test.json</code>. It needs no credentials and does not need to be published.</li>
  <li>Open the <strong>Stakeholder request</strong> node and click <strong>Listen for test event</strong>. Open Join on localhost or 127.0.0.1, follow both "Create a request" links, and submit fictitious data before the listener expires.</li>
  <li>In the webhook output, inspect <code>body.name</code>, <code>body.email</code>, <code>body.subject</code> and <code>body.message</code>. The form confirms receipt only. No email, AI processing or Firebase write takes place. Re-arm the listener before each new test.</li>
</ol>

<h2>Demo</h2>
<ol>
  <li>Open Join, choose "Member log in" and sign in as guest to explore the board.</li>
  <li>Send an email with your request to <code>julian-aergert@gmx.de</code>. Include a subject, a short description and, if you like, a deadline.</li>
  <li>After a short time, a new ticket marked as AI-generated appears in the triage column, with the sender shown as external creator. The daily limit is 10 tickets.</li>
</ol>

<h2>n8n Issue Collector</h2>
<p>The cloud workflow <code>Join - Issue Collector &amp; Status Notifications</code> contains the form-to-task and email-to-task flows and a separate status-notification flow. <code>n8n/issue_collector_main.json</code> is a sanitized local export; changes to it do not automatically update the cloud workflow.</p>
<ol>
  <li>New emails in the <code>INBOX</code> folder are received through IMAP.</li>
  <li>An AI model (Google Gemini) identifies one main task and generates up to five actionable subtasks from each request; the subtasks appear in the task card's detail overlay.</li>
  <li>The entry is written to Firebase and shows up in the triage column of the board.</li>
  <li>Form requests remain in the n8n data table for review and manual deletion. Direct emails remain in the mailbox.</li>
</ol>
<p>After a successful task move to another column, the board sends a status notification for tasks with a creator email. Localhost uses <code>http://localhost:5678/webhook/join-status</code>; other hosts use the cloud collector's <code>POST /webhook/join-status</code>. Notification errors are logged without blocking the move. The cloud webhook acknowledges receipt before the email is sent, so email delivery failures must be checked in n8n executions. The webhook is unauthenticated and accepts the recipient from the request; CORS is not an access control and it must be secured before relying on it in an untrusted production environment.</p>
<p>Run the notification tests with <code>node --test tests/status-notification.test.cjs</code>.</p>

<h2>🤝 Contributing</h2>
<p>Pull requests, bug reports, and feature suggestions are welcome.  
Please open an issue before submitting major changes.</p>

<hr>

<h2>📄 License</h2>
<p>This project is licensed under the <strong>MIT License</strong>.  
See the <code>LICENSE</code> file for details.</p>