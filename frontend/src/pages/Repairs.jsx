import React, { useState, useEffect } from 'react'

function Repairs({ user }) {
  const [repairs, setRepairs] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    location: '',
    deviceType: 'computer'
  })

  useEffect(() => {
    fetchRepairs()
  }, [])

  const fetchRepairs = async () => {
    try {
      const response = await fetch('/api/repairs')
      const data = await response.json()
      setRepairs(data.filter(r => r.reporter_id === user.id))
    } catch (err) {
      console.error('获取报修列表失败:', err)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch('/api/repairs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          reporterId: user.id,
          reporterName: user.name
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage('报修提交成功！')
        setShowModal(false)
        setFormData({
          title: '',
          description: '',
          location: '',
          deviceType: 'computer'
        })
        fetchRepairs()
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('提交失败')
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { text: '待处理', class: 'status-pending' },
      processing: { text: '处理中', class: 'status-processing' },
      completed: { text: '已完成', class: 'status-completed' },
      rejected: { text: '已拒绝', class: 'status-rejected' }
    }
    const s = statusMap[status] || { text: status, class: '' }
    return <span className={`status-badge ${s.class}`}>{s.text}</span>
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

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h3>设备报修</h3>
          <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
            提交报修
          </button>
        </div>
        <div className="card-body">
          {message && <div className="message message-success">{message}</div>}

          {repairs.length === 0 ? (
            <div className="empty-state">
              <p>暂无报修记录</p>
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
                      </div>
                      <p style={{ margin: '0.5rem 0', color: '#666' }}>{repair.description}</p>
                      <div className="list-item-meta">
                        <span>🖥️ {getDeviceTypeText(repair.device_type)}</span>
                        <span>📍 {repair.location}</span>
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
                          <strong>管理员回复：</strong>{repair.admin_remark}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>提交报修</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>设备类型</label>
                  <select 
                    value={formData.deviceType}
                    onChange={(e) => setFormData({...formData, deviceType: e.target.value})}
                  >
                    <option value="computer">电脑</option>
                    <option value="printer">打印机</option>
                    <option value="projector">投影仪</option>
                    <option value="network">网络设备</option>
                    <option value="other">其他设备</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>故障标题</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                    placeholder="简要描述故障"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>故障描述</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    placeholder="详细描述故障情况"
                    rows="4"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>设备位置</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({...formData, location: e.target.value})}
                    placeholder="如：教学楼A301室"
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '提交中...' : '提交报修'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Repairs
