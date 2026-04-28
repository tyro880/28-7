import React, { useState, useEffect } from 'react'

function Activities({ user }) {
  const [activities, setActivities] = useState([])
  const [myRegistrations, setMyRegistrations] = useState([])
  const [activeTab, setActiveTab] = useState('all')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')

  useEffect(() => {
    fetchActivities()
    fetchMyRegistrations()
  }, [user.id])

  const fetchActivities = async () => {
    try {
      const response = await fetch('/api/activities')
      const data = await response.json()
      setActivities(data)
    } catch (err) {
      console.error('获取活动失败:', err)
    }
  }

  const fetchMyRegistrations = async () => {
    try {
      const response = await fetch(`/api/students/${user.id}/registrations`)
      const data = await response.json()
      setMyRegistrations(data)
    } catch (err) {
      console.error('获取报名记录失败:', err)
    }
  }

  const handleRegister = async (activityId) => {
    try {
      const response = await fetch(`/api/activities/${activityId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: user.id, studentName: user.name })
      })
      const data = await response.json()

      if (data.success) {
        setMessage('报名成功！')
        setMessageType('success')
        fetchActivities()
        fetchMyRegistrations()
      } else {
        setMessage(data.message)
        setMessageType('error')
      }
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage('报名失败')
      setMessageType('error')
    }
  }

  const handleCancel = async (activityId) => {
    if (window.confirm('确定要取消报名吗？')) {
      try {
        await fetch(`/api/activities/${activityId}/register`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studentId: user.id })
        })
        setMessage('已取消报名')
        setMessageType('success')
        fetchActivities()
        fetchMyRegistrations()
        setTimeout(() => setMessage(''), 3000)
      } catch (err) {
        setMessage('取消失败')
        setMessageType('error')
      }
    }
  }

  const isRegistered = (activityId) => {
    return myRegistrations.some(r => r.activity_id === activityId)
  }

  const filteredActivities = activeTab === 'all' 
    ? activities 
    : activities.filter(a => isRegistered(a.id))

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h3>活动报名</h3>
        </div>
        <div className="card-body">
          {message && (
            <div className={`message message-${messageType}`}>{message}</div>
          )}

          <div className="tabs">
            <div 
              className={`tab ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              全部活动
            </div>
            <div 
              className={`tab ${activeTab === 'my' ? 'active' : ''}`}
              onClick={() => setActiveTab('my')}
            >
              我的报名 ({myRegistrations.length})
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <div className="empty-state">
              <p>暂无活动</p>
            </div>
          ) : (
            <div className="grid grid-2">
              {filteredActivities.map(activity => {
                const registered = isRegistered(activity.id)
                const isFull = activity.current_participants >= activity.max_participants
                const spotsLeft = activity.max_participants - activity.current_participants

                return (
                  <div key={activity.id} className="card">
                    <div className="card-header">
                      <h4 style={{ margin: 0 }}>{activity.title}</h4>
                      {registered && (
                        <span className="status-badge status-approved">已报名</span>
                      )}
                    </div>
                    <div className="card-body">
                      <p style={{ marginBottom: '1rem', color: '#666' }}>
                        {activity.description}
                      </p>
                      <div className="list-item-meta" style={{ marginBottom: '1rem' }}>
                        <span>📍 {activity.location}</span>
                        <span>📅 {new Date(activity.start_time).toLocaleString()}</span>
                        <span>👥 名额：{activity.current_participants}/{activity.max_participants}</span>
                        <span style={{ 
                          color: spotsLeft > 0 ? '#28a745' : '#dc3545',
                          fontWeight: 'bold'
                        }}>
                          {spotsLeft > 0 ? `剩余 ${spotsLeft} 个名额` : '已满'}
                        </span>
                      </div>
                      <div className="btn-group">
                        {!registered ? (
                          <button 
                            className="btn btn-primary btn-sm"
                            onClick={() => handleRegister(activity.id)}
                            disabled={isFull}
                          >
                            {isFull ? '名额已满' : '立即报名'}
                          </button>
                        ) : (
                          <button 
                            className="btn btn-danger btn-sm"
                            onClick={() => handleCancel(activity.id)}
                          >
                            取消报名
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Activities
