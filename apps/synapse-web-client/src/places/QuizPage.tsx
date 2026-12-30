import CertificationQuiz from 'synapse-react-client/components/CertificationQuiz/CertificationQuiz'
import PlacePageLayout from './PlacePageLayout'

export default function QuizPage() {
  return (
    <PlacePageLayout header={{ title: 'Certification Quiz' }}>
      <CertificationQuiz />
    </PlacePageLayout>
  )
}
