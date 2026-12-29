import { Link } from 'react-router-dom'

export default function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
      <img src="/logo.svg" alt="" width="34" height="34" /> <span>BizAudit <span className="text-plum">AI</span></span>
    </Link>
  )
}
