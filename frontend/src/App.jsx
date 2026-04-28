import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom'
import Login from './pages/Login'
import LostFound from './pages/LostFound'
import Activities from './pages/Activities'
import Repairs from './pages/Repairs'
import Admin from './pages/Admin'

function App() {
  const [user, setUser] = useState(null)

  useEffect(() => {
    const savedUser = localStorage.getItem('user')
    if (savedUser) {
      setUser(JSON.parse(savedUser))
    }
  }, [])

  const handleLogin = (userData) => {
    setUser(userData)
    localStorage.setItem('user', JSON.stringify(userData))
  }

  const handleLogout = () => {
    setUser(null)
    localStorage.removeItem('user')
  }

  if (!user) {
    return <Login onLogin={handleLogin} />
  }

  return (
    <Router>
      <div>
        <nav className="navbar">
          <div className="navbar-content">
            <Link to="/" className="navbar-brand">
              大学生信息化中心
            </Link>
            <div className="navbar-links">
              {user.role === 'student' ? (
                <>
                  <NavLink to="/lost-found">失物招领</NavLink>
                  <NavLink to="/activities">活动报名</NavLink>
                  <NavLink to="/repairs">设备报修</NavLink>
                </>
              ) : (
                <NavLink to="/admin">管理后台</NavLink>
              )}
              <div className="user-info">
                <span>欢迎，{user.name}</span>
                <button className="logout-btn" onClick={handleLogout}>
                  退出
                </button>
              </div>
            </div>
          </div>
        </nav>
        <div className="container" style={{ marginTop: '20px' }}>
          <Routes>
            <Route path="/" element={
              user.role === 'student' 
                ? <Navigate to="/lost-found" replace /> 
                : <Navigate to="/admin" replace />
            } />
            <Route path="/lost-found" element={
              user.role === 'student' ? <LostFound user={user} /> : <Navigate to="/admin" replace />
            } />
            <Route path="/activities" element={
              user.role === 'student' ? <Activities user={user} /> : <Navigate to="/admin" replace />
            } />
            <Route path="/repairs" element={
              user.role === 'student' ? <Repairs user={user} /> : <Navigate to="/admin" replace />
            } />
            <Route path="/admin" element={
              user.role === 'admin' ? <Admin user={user} /> : <Navigate to="/lost-found" replace />
            } />
          </Routes>
        </div>
      </div>
    </Router>
  )
}

function NavLink({ to, children }) {
  const location = useLocation()
  const isActive = location.pathname === to
  
  return (
    <Link to={to} className={isActive ? 'active' : ''}>
      {children}
    </Link>
  )
}

export default App
