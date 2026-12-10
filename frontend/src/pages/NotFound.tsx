import { ButtonLink } from '../components/Button'
import { PageHeader } from '../components/PageHeader'

export default function NotFound() {
  return (
    <div>
      <PageHeader eyebrow="Error 404" title="No specimen at" emphasis="this address.">
        The page you're looking for doesn't exist.
      </PageHeader>
      <ButtonLink to="/">Back to home</ButtonLink>
    </div>
  )
}
