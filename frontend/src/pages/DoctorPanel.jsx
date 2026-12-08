import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const STATUS_COLORS = {
  booked: { bg: '#dbeafe', color: '#1d4ed8' },
  'checked-in': { bg: '#ccfbf1', color: '#0f766e' },
  'in-consultation': { bg: '#ffedd5', color: '#c2410c' },
  completed: { bg: '#dcfce7', color: '#15803d' },
  cancelled: { bg: '#e5e7eb', color: '#4b5563' },
};

const formatDate = (dateValue) => {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return String(dateValue);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

const DoctorPanel = () => {
  const { role, token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (role !== 'doctor') return;

    const fetchAllAppointments = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_URL}/appointments`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || 'Failed to load appointments.');
        }
        setAppointments(data.data || []);
      } catch (err) {
        setError(err.message || 'Unable to load appointments.');
      } finally {
        setLoading(false);
      }
    };

    fetchAllAppointments();
  }, [role, token, logout, navigate]);

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  const handleAdvanceStatus = async (appointmentId) => {
    setError('');
    try {
      const res = await fetch(`${API_URL}/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to update status.');
        return;
      }
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === appointmentId ? { ...item, status: data.data.status } : item
        )
      );
    } catch (err) {
      setError('Network error while updating status.');
    }
  };

  return (
    <div className="page-container">
      <h1>Doctor Panel</h1>
      <p style={{ marginBottom: '1rem', color: '#475569' }}>
        Manage patient visit progression (booked → checked-in → in-consultation → completed).
      </p>

      {error && <div className="alert-error">{error}</div>}
      {loading && <p>Loading appointments...</p>}
      {!loading && appointments.length === 0 && <p>No appointments found.</p>}

      {!loading && appointments.length > 0 && (
        <div className="appointments-grid">
          {appointments.map((appt) => {
            const badgeStyle = STATUS_COLORS[appt.status] || {
              bg: '#e5e7eb',
              color: '#374151',
            };
            const nextLabel = NEXT_STATUS[appt.status];

            return (
              <div key={appt._id} className="appointment-card">
                <div className="card-header">
                  <span className="appointment-no">{appt.appointmentNo}</span>
                  <span
                    className="status-pill"
                    style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.color }}
                  >
                    {appt.status}
                  </span>
                </div>

                <div className="card-body">
                  <p>
                    <strong>Patient:</strong> {appt.patientId?.name || 'N/A'}
                  </p>
                  <p>
                    <strong>Doctor:</strong> {appt.doctorId?.name || 'N/A'}
                  </p>
                  <p>
                    <strong>Date:</strong> {formatDate(appt.date)}
                  </p>
                  <p>
                    <strong>Time Slot:</strong> {appt.timeSlot}
                  </p>
                  <p>
                    <strong>Visit Type:</strong> {appt.visitType}
                  </p>
                </div>

                {nextLabel && (
                  <div className="card-actions">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => handleAdvanceStatus(appt._id)}
                    >
                      Mark {nextLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DoctorPanel;
