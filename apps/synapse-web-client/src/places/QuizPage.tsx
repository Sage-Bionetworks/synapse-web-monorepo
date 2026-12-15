import CertificationQuiz from 'synapse-react-client/components/CertificationQuiz/CertificationQuiz'
import SWCHeader from 'synapse-react-client/components/layout/SWCHeader'
import styles from './PlacePageLayout.module.scss'

export default function QuizPage() {
  return (
    <>
      <SWCHeader title="Certification Quiz" />
      <div className={styles.content}>
        <CertificationQuiz />
      </div>
    </>
  )
}
