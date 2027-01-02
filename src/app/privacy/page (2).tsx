import type { Metadata } from 'next'
import '../legal.css'

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What People of Vizag collects and who can see it.',
}

export default function Privacy() {
  return (
    <div className="legal">
      <main>
        <div className="kicker">People of Vizag</div>
        <h1>Privacy</h1>
        <p>What the city knows about you, why, and who can see it. This describes what the site actually does today.</p>

        <h2>What we hold</h2>
        <ul>
          <li><strong>Your email address.</strong> Used to send you a sign-in code and, if you allow it, to tell you about messages you missed. It is never shown on your profile.</li>
          <li><strong>What you put on your profile:</strong> the name you choose, your role, company, the area you stand in, skills, and any links you add. All of it is public to other people using the city.</li>
          <li><strong>Your messages.</strong> Stored so the person you wrote to can read them. They are readable only by you and them.</li>
          <li><strong>Blocks and reports.</strong> Who blocked whom, and what was reported. Reports are read by whoever runs the city.</li>
          <li><strong>Basic technical data</strong> needed to serve the site and keep it working.</li>
        </ul>

        <h2>Who can see what</h2>
        <p>Your profile is public to other people in the city, by design. Your email is not. Your messages are visible only to you and the person you sent them to - the database refuses reads from anyone else, including someone who guesses the thread. Your area is shown as the neighbourhood you chose, not your exact location: the city does not ask for or use your device&apos;s GPS.</p>

        <h2>What we do not do</h2>
        <ul>
          <li>No selling data, and no advertising trackers inside the city.</li>
          <li>No reading of your messages except where a report is made about them, or where the law requires it.</li>
          <li>No Google Street View or Maps imagery: the city is drawn from open map data.</li>
        </ul>

        <h2>Keeping and removing it</h2>
        <p>Messages and profile data stay while your account exists. Ask for your account to be removed and your profile and messages go with it. Blocks and reports may be kept after that where they are needed to keep other people safe.</p>

        <h2>Contact</h2>
        <p>For anything to do with your data, use the <a href="/support">support page</a>.</p>

        <a className="back" href="/">← Back to the city</a>
        <div className="stamp">Map data © OpenStreetMap contributors · Draft for review · People of Vizag</div>
      </main>
    </div>
  )
}
