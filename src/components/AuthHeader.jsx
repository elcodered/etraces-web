import butuanSeal from '../assets/images/Butuan_logo.png'

export default function AuthHeader() {
  return (
    <header className="cgb-login-header">
      <div className="cgb-government-lockup">
        <img src={butuanSeal} alt="City Government of Butuan official seal" className="cgb-government-seal" />
        <div className="cgb-government-copy">
          <p className="cgb-republic">Republic of the Philippines</p>
          <p>City Transportation and Traffic Management Department</p>
        </div>
      </div>
      <div className="cgb-system-copy">
        <h1>Tricycle Regulatory Applications Complaints &amp; E-Inspection System</h1>
        <p>version 2.0</p>
      </div>
    </header>
  )
}
