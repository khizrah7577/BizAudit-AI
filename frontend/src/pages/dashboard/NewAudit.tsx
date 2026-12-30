import UrlForm from '../../components/UrlForm'
import { PageTitle } from '../../components/ui'

export default function NewAudit() {
  return (
    <div className="pt-6 sm:pt-16">
      <PageTitle title="Which page should we check?">Use a public page you own or have permission to test. An audit usually takes about a minute.</PageTitle>
      <UrlForm />
    </div>
  )
}
