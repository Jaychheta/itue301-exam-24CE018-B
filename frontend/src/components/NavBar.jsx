import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NavBar = () => {
  const { token, role, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="nav-brand">
        <Link to="/" className="brand-link">
          MediSlot
        </Link>
      </div>
      <div className="nav-links">
        {!token && <Link to="/">Login</Link>}
        {token && <Link to="/book">Book Appointment</Link>}
        {token && <Link to="/my-appointments">My Appointments</Link>}
        {token && role === 'doctor' && <Link to="/doctor">Doctor Panel</Link>}
        {token && (
          <span className="nav-user">
            {user?.name} ({role})
          </span>
        )}
        {token && (
          <button type="button" className="btn-logout" onClick={handleLogout}>
            Logout
          </button>
        )}
      </div>
    </nav>
  );
};

export default NavBar;
