import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DoctorPanel = () => {
  const { role } = useAuth();

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  return (
    <div className="page-container">
      <div className="card-box">
        <h1>Doctor Panel</h1>
        <p>
          Manage patient visit progression (booked → checked-in → in-consultation →
          completed) and doctor availability from this panel.
        </p>
      </div>
    </div>
  );
};

export default DoctorPanel;
