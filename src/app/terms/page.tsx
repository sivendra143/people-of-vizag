import type { Metadata } from 'next'
import '../legal.css'

export const metadata: Metadata = {
  title: 'Terms',
  description: 'The rules for using People of Vizag.',
}

export default function Terms() {
  return (
    <div className="legal">
      <main>
        <div className="kicker">People of Vizag</div>
        <h1>Terms</h1>
        <p>This is a working model of Visakhapatnam that you can walk around. These are the rules for using it.</p>

        <h2>What this place is</h2>
        <p>The city is built from open map data, so the streets and landmarks are real places. Buildings and shopfronts are still being added, and some of them are approximations. Nothing here is a survey, a directory you should rely on for navigation, or an official record of any business.</p>

        <h2>Your account</h2>
        <ul>
          <li>Sign in with your own email address. One person, one account.</li>
          <li>Use your real name if you want to be recognised, and describe your work honestly. Do not impersonate someone else or claim a job or company that is not yours.</li>
          <li>You are responsible for what you post and for keeping access to your email.</li>
        </ul>

        <h2>How to behave</h2>
        <ul>
          <li>No harassment, threats, hate, or sexual content aimed at anyone.</li>
          <li>No spam, advertising, or recruiting people into anything.</li>
          <li>No sharing someone else&apos;s private information.</li>
          <li>No automated scraping, bots, or attempts to break or overload the site.</li>
        </ul>
        <p>Every message can be blocked and reported from the moment you receive it. Reports go to whoever runs the city, and they can remove a profile or close an account.</p>

        <h2>Content</h2>
        <p>You keep what you write. By posting it here you allow the city to show it to other people using the site. We may remove anything that breaks these rules.</p>

        <h2>Ending it</h2>
        <p>You can stop using the city at any time, and you can ask for your account and profile to be removed. Accounts that break these rules may be closed without notice.</p>

        <h2>No warranty</h2>
        <p>This is a young product offered as it is. It may be unavailable, lose data, or change. To the extent the law allows, no responsibility is taken for losses arising from using it.</p>

        <a className="back" href="/">← Back to the city</a>
        <div className="stamp">Map data © OpenStreetMap contributors · Draft for review · People of Vizag</div>
      </main>
    </div>
  )
}
