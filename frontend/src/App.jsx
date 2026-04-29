import React, { useState, useEffect, createContext, useContext } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom'
import Login from './pages/Login'
import LostFound from './pages/LostFound'
import Activities from './pages/Activities'
import Repairs from './pages/Repairs'
import Errands from './pages/Errands'
import Admin from './pages/Admin'
import Maintainer from './pages/Maintainer'

const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export async function fetchWithAuth(url, options = {}) {
  const token = localStorage.getItem('authToken')
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  }
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(url, {
    ...options,
    headers
  })

  return response
}

function App() {
  const [user, setUser] = useState(null)
  const [authToken, setAuthToken] = useState(null)

  useEffect(() => {
    const savedUser = localStorage.getItem('user')
    const savedToken = localStorage.getItem('authToken')
    if (savedUser && savedToken) {
      setUser(JSON.parse(savedUser))
      setAuthToken(savedToken)
    }
  }, [])

  const handleLogin = (loginResult) => {
    const { user: userData, token } = loginResult
    setUser(userData)
    setAuthToken(token)
    localStorage.setItem('user', JSON.stringify(userData))
    localStorage.setItem('authToken', token)
  }

  const handleLogout = async () => {
    const token = localStorage.getItem('authToken')
    if (token) {
      try {
        await fetch('/api/logout', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
      } catch (err) {
        console.log('退出登录 API 调用失败:', err)
      }
    }
    
    setUser(null)
    setAuthToken(null)
    localStorage.removeItem('user')
    localStorage.removeItem('authToken')
  }

  const updateUserBalance = (newBalance) => {
    const updatedUser = { ...user, balance: newBalance }
    setUser(updatedUser)
    localStorage.setItem('user', JSON.stringify(updatedUser))
  }

  if (!user) {
    return <Login onLogin={handleLogin} />
  }

  const renderNavLinks = () => {
    if (user.role === 'student') {
      return (
        <>
          <NavLink to="/lost-found">失物招领</NavLink>
          <NavLink to="/activities">活动报名</NavLink>
          <NavLink to="/repairs">设备报修</NavLink>
          <NavLink to="/errands">校园跑腿</NavLink>
        </>
      )
    } else if (user.role === 'maintainer') {
      return (
        <NavLink to="/maintainer">我的工单</NavLink>
      )
    } else {
      return (
        <NavLink to="/admin">管理后台</NavLink>
      )
    }
  }

  const getDefaultRoute = () => {
    if (user.role === 'student') return '/lost-found'
    if (user.role === 'maintainer') return '/maintainer'
    return '/admin'
  }

  return (
    <Router>
    <AuthContext.Provider value={{ user, authToken, updateUserBalance }}>
      <div>
        <nav className="navbar">
          <div className="navbar-content">
            <Link to="/" className="navbar-brand">
              大学生信息化中心
            </Link>
            <div className="navbar-links">
              {renderNavLinks()}
              <div className="user-info">
                <span>欢迎，{user.name} ({user.role === 'maintainer' ? '维修人员' : user.role === 'admin' ? '管理员' : '学生'})</span>
                {user.balance !== undefined && (
                  <span style={{ marginLeft: '1rem', color: '#28a745', fontWeight: 'bold' }}>
                    💰 余额: ¥{user.balance.toFixed(2)}
                  </span>
                )}
                <button className="logout-btn" onClick={handleLogout}>
                  退出
                </button>
              </div>
            </div>
          </div>
        </nav>
        <div className="container" style={{ marginTop: '20px' }}>
          <Routes>
            <Route path="/" element={<Navigate to={getDefaultRoute()} replace />} />
            <Route path="/lost-found" element={
              user.role === 'student' ? <LostFound user={user} /> : <Navigate to={getDefaultRoute()} replace />
            } />
            <Route path="/activities" element={
              user.role === 'student' ? <Activities user={user} /> : <Navigate to={getDefaultRoute()} replace />
            } />
            <Route path="/repairs" element={
              user.role === 'student' ? <Repairs user={user} /> : <Navigate to={getDefaultRoute()} replace />
            } />
            <Route path="/errands" element={
              user.role === 'student' ? <Errands user={user} /> : <Navigate to={getDefaultRoute()} replace />
            } />
            <Route path="/admin" element={
              user.role === 'admin' ? <Admin user={user} /> : <Navigate to={getDefaultRoute()} replace />
            } />
            <Route path="/maintainer" element={
              user.role === 'maintainer' ? <Maintainer user={user} /> : <Navigate to={getDefaultRoute()} replace />
            } />
          </Routes>
        </div>
      </div>
    </AuthContext.Provider>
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
