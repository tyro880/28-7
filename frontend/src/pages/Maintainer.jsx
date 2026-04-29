import React, { useState, useEffect, useCallback } from 'react'

function Maintainer({ user }) {
  const [repairs, setRepairs] = useState([])
  const [showProgressModal, setShowProgressModal] = useState(false)
  const [selectedRepair, setSelectedRepair] = useState(null)
  const [progressHistory, setProgressHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [notification, setNotification] = useState(null)

  const [progressForm, setProgressForm] = useState({
    progress: 'arrived',
    progressDescription: ''
  })

  useEffect(() => {
    fetchRepairs()
    setupSSE()
    return () => {
      if (window.sseSource) {
        window.sseSource.close()
      }
    }
  }, [])

  const setupSSE = useCallback(() => {
    if (window.sseSource) {
      window.sseSource.close()
    }

    const sseUrl = `http://localhost:3001/api/sse/${user.id}`
    const eventSource = new EventSource(sseUrl)
    window.sseSource = eventSource

    eventSource.onopen = () => {
      console.log('SSE连接已建立')
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        console.log('收到SSE消息:', data)
        handleSSEMessage(data)
      } catch (err) {
        console.error('解析SSE消息失败:', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('SSE连接错误:', err)
      eventSource.close()
      setTimeout(() => setupSSE(), 3000)
    }
  }, [user.id])

  const handleSSEMessage = (data) => {
    switch (data.type) {
      case 'new_repair_assigned':
        setNotification({
          type: 'success',
          message: data.message,
          repairId: data.repairId
        })
        fetchRepairs()
        setTimeout(() => setNotification(null), 5000)
        break
      case 'repair_progress_updated_self':
        setNotification({
          type: 'info',
          message: `工单进度已更新：${data.progressDescription}`
        })
        fetchRepairs()
        setTimeout(() => setNotification(null), 3000)
        break
      default:
        break
    }
  }

  const fetchRepairs = async () => {
    try {
      const response = await fetch(`/api/maintainer/repairs?maintainerId=${user.id}`)
      const data = await response.json()
      setRepairs(data)
    } catch (err) {
      console.error('获取工单失败:', err)
    }
  }

  const fetchProgressHistory = async (repairId) => {
    try {
      const response = await fetch(`/api/repairs/${repairId}/progress`)
      const data = await response.json()
      setProgressHistory(data)
    } catch (err) {
      console.error('获取进度历史失败:', err)
      setProgressHistory([])
    }
  }

  const openProgressModal = async (repair) => {
    setSelectedRepair(repair)
    setProgressForm({
      progress: getNextProgress(repair.current_progress),
      progressDescription: ''
    })
    await fetchProgressHistory(repair.id)
    setShowProgressModal(true)
  }

  const getNextProgress = (currentProgress) => {
    const progressOrder = ['pending', 'assigned', 'arrived', 'repairing', 'completed']
    const currentIndex = progressOrder.indexOf(currentProgress)
    if (currentIndex >= 0 && currentIndex < progressOrder.length - 1) {
      return progressOrder[currentIndex + 1]
    }
    return currentProgress || 'arrived'
  }

  const handleUpdateProgress = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch(`/api/maintainer/repairs/${selectedRepair.id}/progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          progress: progressForm.progress,
          progressDescription: progressForm.progressDescription || null,
          maintainerId: user.id,
          maintainerName: user.name
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage('进度更新成功！')
        setShowProgressModal(false)
        fetchRepairs()
        setTimeout(() => setMessage(''), 3000)
      } else {
        setMessage(data.message || '更新失败')
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('更新失败')
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { text: '待处理', class: 'status-pending' },
      assigned: { text: '已指派', class: 'status-assigned' },
      processing: { text: '处理中', class: 'status-processing' },
      completed: { text: '已完成', class: 'status-completed' },
      rejected: { text: '已拒绝', class: 'status-rejected' }
    }
    const s = statusMap[status] || { text: status, class: '' }
    return <span className={`status-badge ${s.class}`}>{s.text}</span>
  }

  const getProgressBadge = (progress) => {
    const progressMap = {
      pending: { text: '待处理', class: 'status-pending' },
      assigned: { text: '已指派', class: 'status-assigned' },
      arrived: { text: '已到达', class: 'status-arrived' },
      repairing: { text: '维修中', class: 'status-repairing' },
      completed: { text: '已完成', class: 'status-completed' }
    }
    const p = progressMap[progress] || { text: progress, class: '' }
    return <span className={`status-badge ${p.class}`}>{p.text}</span>
  }

  const getProgressText = (progress) => {
    const texts = {
      pending: '待处理',
      assigned: '已指派',
      arrived: '已到达',
      repairing: '维修中',
      completed: '已完成'
    }
    return texts[progress] || progress
  }

  const getDeviceTypeText = (type) => {
    const types = {
      computer: '电脑',
      printer: '打印机',
      projector: '投影仪',
      network: '网络设备',
      other: '其他设备'
    }
    return types[type] || type
  }

  const pendingCount = repairs.filter(r => r.status === 'pending' || r.status === 'assigned' || r.status === 'processing').length
  const completedCount = repairs.filter(r => r.status === 'completed').length

  return (
    <div>
      {message && <div className="message message-success">{message}</div>}
      
      {notification && (
        <div className={`message ${notification.type === 'success' ? 'message-success' : 'message-info'}`} 
             style={{ position: 'fixed', top: '20px', right: '20px', zIndex: '9999', maxWidth: '400px' }}>
          {notification.message}
        </div>
      )}

      <div className="grid grid-3" style={{ marginBottom: '1.5rem' }}>
        <div className="stats-card">
          <div className="number">{repairs.length}</div>
          <div className="label">总工单数</div>
        </div>
        <div className="stats-card">
          <div className="number" style={{ color: '#ffc107' }}>{pendingCount}</div>
          <div className="label">待处理</div>
        </div>
        <div className="stats-card">
          <div className="number" style={{ color: '#28a745' }}>{completedCount}</div>
          <div className="label">已完成</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>我的工单</h3>
          <button className="btn btn-primary btn-sm" onClick={fetchRepairs}>
            刷新
          </button>
        </div>
        <div className="card-body">
          {repairs.length === 0 ? (
            <div className="empty-state">
              <p>暂无工单</p>
            </div>
          ) : (
            <div>
              {repairs.map(repair => (
                <div key={repair.id} className="list-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div className="list-item-title">
                        {repair.title}
                        {' '}{getStatusBadge(repair.status)}
                        {repair.current_progress && (
                          <span style={{ marginLeft: '0.5rem' }}>
                            {getProgressBadge(repair.current_progress)}
                          </span>
                        )}
                        {repair.rating && (
                          <span style={{ marginLeft: '0.5rem', color: '#ffc107' }}>
                            {'★'.repeat(repair.rating)}{'☆'.repeat(5 - repair.rating)}
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '0.5rem 0', color: '#666' }}>{repair.description}</p>
                      <div className="list-item-meta">
                        <span>🖥️ {getDeviceTypeText(repair.device_type)}</span>
                        <span>📍 {repair.location}</span>
                        <span>👤 报修人：{repair.reporter_name}</span>
                        <span>📅 提交时间：{new Date(repair.created_at).toLocaleString()}</span>
                      </div>
                      {repair.admin_remark && (
                        <div style={{ 
                          marginTop: '0.5rem', 
                          padding: '0.5rem', 
                          background: '#f8f9fa', 
                          borderRadius: '4px',
                          fontSize: '0.875rem'
                        }}>
                          <strong>管理员备注：</strong>{repair.admin_remark}
                        </div>
                      )}
                      {repair.comment && (
                        <div style={{ 
                          marginTop: '0.5rem', 
                          padding: '0.5rem', 
                          background: '#fff3cd', 
                          borderRadius: '4px',
                          fontSize: '0.875rem'
                        }}>
                          <strong>学生评价：</strong>
                          <span style={{ color: '#ffc107' }}>
                            {'★'.repeat(repair.rating)}{'☆'.repeat(5 - repair.rating)}
                          </span>
                          {' - '}{repair.comment}
                        </div>
                      )}
                    </div>
                    {repair.status !== 'completed' && repair.status !== 'rejected' && (
                      <button 
                        className="btn btn-info btn-sm"
                        onClick={() => openProgressModal(repair)}
                      >
                        更新进度
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showProgressModal && selectedRepair && (
        <div className="modal-overlay" onClick={() => setShowProgressModal(false)}>
          <div className="modal" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>更新工单进度</h3>
              <button className="modal-close" onClick={() => setShowProgressModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
                <p style={{ margin: 0 }}><strong>标题：</strong>{selectedRepair.title}</p>
                <p style={{ margin: '0.5rem 0 0 0' }}><strong>描述：</strong>{selectedRepair.description}</p>
                <p style={{ margin: '0.5rem 0 0 0' }}>
                  <strong>当前状态：</strong>{getStatusBadge(selectedRepair.status)}
                  {selectedRepair.current_progress && (
                    <span style={{ marginLeft: '0.5rem' }}>
                      {getProgressBadge(selectedRepair.current_progress)}
                    </span>
                  )}
                </p>
              </div>

              {progressHistory.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ marginBottom: '0.75rem' }}>进度历史</h4>
                  <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: '4px' }}>
                    {progressHistory.map((item, index) => (
                      <div key={item.id} style={{ 
                        padding: '0.75rem 1rem', 
                        borderBottom: index < progressHistory.length - 1 ? '1px solid #dee2e6' : 'none'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            {getProgressBadge(item.progress_status)}
                            <span style={{ marginLeft: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                              - {item.updated_by_name}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.75rem', color: '#999' }}>
                            {new Date(item.created_at).toLocaleString()}
                          </span>
                        </div>
                        {item.progress_description && (
                          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.875rem', color: '#666' }}>
                            {item.progress_description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleUpdateProgress}>
                <div className="form-group">
                  <label>更新进度</label>
                  <select 
                    value={progressForm.progress}
                    onChange={(e) => setProgressForm({...progressForm, progress: e.target.value})}
                  >
                    <option value="arrived">已到达现场</option>
                    <option value="repairing">维修中</option>
                    <option value="completed">维修完成</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>进度说明（可选）</label>
                  <textarea
                    value={progressForm.progressDescription}
                    onChange={(e) => setProgressForm({...progressForm, progressDescription: e.target.value})}
                    placeholder="请输入进度说明..."
                    rows="3"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '更新中...' : '确认更新'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Maintainer
