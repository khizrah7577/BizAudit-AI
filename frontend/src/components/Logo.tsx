import { Link } from 'react-router-dom'

export default function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display font-bold text-white">
      <img src="/favicon.svg" alt="" className="h-8 w-8" /> BizAudit <span className="text-cyanx">AI</span>
    </Link>
  )
}
