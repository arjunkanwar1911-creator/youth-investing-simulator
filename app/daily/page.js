import fs from 'node:fs';
import path from 'node:path';
import '../time-machine/page.css';
import '../challenge/page.css';
import './page.css';
import PageClient from './client';

export const metadata = {
  title: "Daily challenge — Youth Investing Simulator",
  description: "A new puzzle every day, the same for everyone. Play to build a streak and earn pretend money.",
};

// The page's words and boxes live in body.html. Next.js reads them here, on the server.
export default function Page() {
  const html = fs.readFileSync(path.join(process.cwd(), 'app/daily/body.html'), 'utf8');
  return <PageClient html={html} />;
}
