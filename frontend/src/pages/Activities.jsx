import React, { useState, useEffect } from 'react'

function Activities({ user }) {
  const [activities, setActivities] = useState([])
  const [myRegistrations, setMyRegistrations] = useState([])
  const [activeTab, setActiveTab] = useState('all')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState(null)
  const [checkinCode, setCheckinCode] = useState('')
  const [showCheckinSuccess, setShowCheckinSuccess] = useState(false)
  const [lastCheckinCode, setLastCheckinCode] = useState('')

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
        setLastCheckinCode(data.checkinCode)
        setShowCheckinSuccess(true)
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

  const handleCheckin = async () => {
    if (!checkinCode.trim()) {
      setMessage('请输入签到码')
      setMessageType('error')
      setTimeout(() => setMessage(''), 3000)
      return
    }

    try {
      const response = await fetch(`/api/activities/${selectedActivity.id}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          studentId: user.id, 
          checkinCode: checkinCode.trim().toUpperCase() 
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage(data.message)
        setMessageType('success')
        setCheckinCode('')
        fetchMyRegistrations()
        setShowDetailModal(false)
      } else {
        setMessage(data.message)
        setMessageType('error')
      }
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage('签到失败')
      setMessageType('error')
    }
  }

  const openDetail = (activity) => {
    setSelectedActivity(activity)
    setCheckinCode('')
    setShowDetailModal(true)
  }

  const getMyRegistration = (activityId) => {
    return myRegistrations.find(r => r.activity_id === activityId)
  }

  const isRegistered = (activityId) => {
    return myRegistrations.some(r => r.activity_id === activityId)
  }

  const filteredActivities = activeTab === 'all' 
    ? activities 
    : activities.filter(a => isRegistered(a.id))

  const renderStars = (count, max = 5) => {
    return (
      <span style={{ color: '#ffc107' }}>
        {'★'.repeat(count)}{'☆'.repeat(max - count)}
      </span>
    )
  }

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

          {showCheckinSuccess && (
            <div className="message message-success" style={{ position: 'relative' }}>
              <p style={{ margin: 0, marginBottom: '0.5rem' }}>报名成功！请保存好您的签到码：</p>
              <p style={{ 
                margin: 0, 
                fontSize: '1.5rem', 
                fontWeight: 'bold', 
                letterSpacing: '0.5rem',
                background: '#f8f9fa',
                padding: '0.5rem',
                borderRadius: '4px',
                textAlign: 'center'
              }}>
                {lastCheckinCode}
              </p>
              <button 
                className="modal-close" 
                onClick={() => setShowCheckinSuccess(false)}
                style={{ position: 'absolute', top: '0.5rem', right: '0.5rem' }}
              >
                &times;
              </button>
            </div>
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
                const registration = getMyRegistration(activity.id)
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
                      {registration && (
                        <div style={{ 
                          marginBottom: '1rem', 
                          padding: '0.75rem', 
                          background: '#e7f3ff', 
                          borderRadius: '4px',
                          fontSize: '0.875rem'
                        }}>
                          <p style={{ margin: 0 }}>
                            <strong>签到码：</strong>
                            <span style={{ 
                              fontFamily: 'monospace', 
                              fontSize: '1.2rem', 
                              fontWeight: 'bold',
                              letterSpacing: '0.25rem',
                              color: '#007bff'
                            }}>
                              {registration.checkin_code}
                            </span>
                          </p>
                          <p style={{ margin: '0.25rem 0 0 0' }}>
                            <strong>签到状态：</strong>
                            {registration.is_checked_in ? (
                              <span style={{ color: '#28a745', fontWeight: 'bold' }}>
                                已签到 ({new Date(registration.checked_in_at).toLocaleString()})
                              </span>
                            ) : (
                              <span style={{ color: '#ffc107', fontWeight: 'bold' }}>
                                未签到
                              </span>
                            )}
                          </p>
                        </div>
                      )}
                      <div className="btn-group">
                        <button 
                          className="btn btn-info btn-sm"
                          onClick={() => openDetail(activity)}
                        >
                          查看详情
                        </button>
                        {!registered ? (
                          <button 
                            className="btn btn-primary btn-sm"
                            onClick={() => handleRegister(activity.id)}
                            disabled={isFull}
                          >
                            {isFull ? '名额已满' : '立即报名'}
                          </button>
                        ) : (
                          !registration?.is_checked_in && (
                            <button 
                              className="btn btn-danger btn-sm"
                              onClick={() => handleCancel(activity.id)}
                            >
                              取消报名
                            </button>
                          )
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

      {showDetailModal && selectedActivity && (
        <div className="modal-overlay" onClick={() => setShowDetailModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{selectedActivity.title}</h3>
              <button className="modal-close" onClick={() => setShowDetailModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1.5rem' }}>
                <p><strong>描述：</strong>{selectedActivity.description}</p>
                <p><strong>地点：</strong>{selectedActivity.location}</p>
                <p><strong>时间：</strong>{new Date(selectedActivity.start_time).toLocaleString()} - {new Date(selectedActivity.end_time).toLocaleString()}</p>
                <p><strong>报名人数：</strong>{selectedActivity.current_participants}/{selectedActivity.max_participants}</p>
              </div>

              {isRegistered(selectedActivity.id) && (
                <div>
                  {(() => {
                    const reg = getMyRegistration(selectedActivity.id)
                    if (!reg) return null
                    
                    if (reg.is_checked_in) {
                      return (
                        <div style={{ 
                          padding: '1rem', 
                          background: '#d4edda', 
                          borderRadius: '4px',
                          textAlign: 'center'
                        }}>
                          <p style={{ margin: 0, color: '#155724', fontWeight: 'bold', fontSize: '1.1rem' }}>
                            ✓ 您已完成签到
                          </p>
                          <p style={{ margin: '0.5rem 0 0 0', color: '#155724', fontSize: '0.875rem' }}>
                            签到时间：{new Date(reg.checked_in_at).toLocaleString()}
                          </p>
                        </div>
                      )
                    }

                    const now = new Date()
                    const startTime = new Date(selectedActivity.start_time)
                    const endTime = new Date(selectedActivity.end_time)
                    const canCheckin = now >= startTime && now <= endTime

                    return (
                      <div>
                        <div style={{ 
                          marginBottom: '1rem', 
                          padding: '0.75rem', 
                          background: '#fff3cd', 
                          borderRadius: '4px'
                        }}>
                          <p style={{ margin: 0, fontSize: '0.875rem' }}>
                            <strong>您的签到码：</strong>
                            <span style={{ 
                              fontFamily: 'monospace', 
                              fontSize: '1.5rem', 
                              fontWeight: 'bold',
                              letterSpacing: '0.5rem',
                              color: '#856404'
                            }}>
                              {reg.checkin_code}
                            </span>
                          </p>
                        </div>

                        {canCheckin ? (
                          <div className="form-group">
                            <label>输入签到码完成签到</label>
                            <input
                              type="text"
                              value={checkinCode}
                              onChange={(e) => setCheckinCode(e.target.value.toUpperCase())}
                              placeholder="请输入6位签到码"
                              maxLength={6}
                              style={{ textTransform: 'uppercase', letterSpacing: '0.25rem', fontSize: '1.2rem', textAlign: 'center' }}
                            />
                            <button 
                              className="btn btn-primary"
                              onClick={handleCheckin}
                              style={{ marginTop: '0.5rem', width: '100%' }}
                            >
                              确认签到
                            </button>
                          </div>
                        ) : (
                          <div style={{ 
                            padding: '1rem', 
                            background: now < startTime ? '#e7f3ff' : '#f8d7da', 
                            borderRadius: '4px',
                            textAlign: 'center'
                          }}>
                            <p style={{ margin: 0, fontWeight: 'bold' }}>
                              {now < startTime ? '⏳ 活动尚未开始' : '⏰ 活动已结束'}
                            </p>
                            <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem' }}>
                              {now < startTime 
                                ? `签到时间：${new Date(startTime).toLocaleString()} - ${new Date(endTime).toLocaleString()}`
                                : `签到时间已过：${new Date(startTime).toLocaleString()} - ${new Date(endTime).toLocaleString()}`
                              }
                            </p>
                          </div>
                        )}
                      </div>
                    )
                  })()}
                </div>
              )}

              {!isRegistered(selectedActivity.id) && (
                <div className="btn-group" style={{ justifyContent: 'center' }}>
                  <button 
                    className="btn btn-primary"
                    onClick={() => {
                      handleRegister(selectedActivity.id)
                      setShowDetailModal(false)
                    }}
                    disabled={selectedActivity.current_participants >= selectedActivity.max_participants}
                  >
                    {selectedActivity.current_participants >= selectedActivity.max_participants ? '名额已满' : '立即报名'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Activities