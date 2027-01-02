import type { Metadata } from 'next'
import '../legal.css'

export const metadata: Metadata = {
  title: 'Support',
  description: 'Get help, report a problem, or ask for your account to be removed.',
}

export default function Support() {
  return (
    <div className="legal">
      <main>
        <div className="kicker">People of Vizag</div>
        <h1>Support</h1>
        <p>Something broken, someone behaving badly, or you want your account gone. Here is where to take each of those.</p>

        <h2>Report a person or a message</h2>
        <p>The fastest route is inside the city: open the message or the person, and use Block and Report. A report reaches whoever runs the city with the thread attached, and blocking stops them contacting you again straight away.</p>

        <h2>Your account</h2>
        <p>To remove your account and profile, write to <a href="mailto:hello@itprior.com">hello@itprior.com</a> from the email address you signed up with. Everything attached to that account is removed with it.</p>

        <h2>Something is broken</h2>
        <p>Tell us what you were doing, what you expected, and what happened instead. A screenshot of the screen helps more than a description of it. If the city will not load on your phone, say which phone and which browser.</p>

        <h2>Safety</h2>
        <p>If someone is threatening you or sharing something private, report it in the app and write to us at the address above. You do not need to keep talking to them to report them.</p>

        <h2>Contact</h2>
        <p><a href="mailto:hello@itprior.com">hello@itprior.com</a></p>

        <a className="back" href="/">← Back to the city</a>
        <div className="stamp">Map data © OpenStreetMap contributors · Draft for review · People of Vizag</div>
      </main>
    </div>
  )
}
