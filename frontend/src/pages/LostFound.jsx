import React, { useState, useEffect } from 'react'

function LostFound({ user }) {
  const [items, setItems] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [activeTab, setActiveTab] = useState('all')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'lost',
    location: '',
    contact: ''
  })

  useEffect(() => {
    fetchItems()
  }, [])

  const fetchItems = async () => {
    try {
      const response = await fetch('/api/lost-found')
      const data = await response.json()
      setItems(data)
    } catch (err) {
      console.error('获取数据失败:', err)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch('/api/lost-found', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          authorId: user.id,
          authorName: user.name
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage('发布成功，等待管理员审核')
        setShowModal(false)
        setFormData({
          title: '',
          description: '',
          type: 'lost',
          location: '',
          contact: ''
        })
        fetchItems()
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('发布失败')
    } finally {
      setLoading(false)
    }
  }

  const handleClaim = async (id) => {
    if (window.confirm('确认标记为已认领？')) {
      try {
        await fetch(`/api/lost-found/${id}/claim`, { method: 'PUT' })
        fetchItems()
      } catch (err) {
        console.error('操作失败:', err)
      }
    }
  }

  const filteredItems = items.filter(item => {
    if (activeTab === 'all') return true
    if (activeTab === 'lost') return item.type === 'lost'
    if (activeTab === 'found') return item.type === 'found'
    return true
  })

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { text: '待审核', class: 'status-pending' },
      approved: { text: '已通过', class: 'status-approved' },
      rejected: { text: '已拒绝', class: 'status-rejected' },
      claimed: { text: '已认领', class: 'status-claimed' }
    }
    const s = statusMap[status] || { text: status, class: '' }
    return <span className={`status-badge ${s.class}`}>{s.text}</span>
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h3>失物招领</h3>
          <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
            发布信息
          </button>
        </div>
        <div className="card-body">
          {message && <div className="message message-success">{message}</div>}
          
          <div className="tabs">
            <div 
              className={`tab ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              全部
            </div>
            <div 
              className={`tab ${activeTab === 'lost' ? 'active' : ''}`}
              onClick={() => setActiveTab('lost')}
            >
              寻物启事
            </div>
            <div 
              className={`tab ${activeTab === 'found' ? 'active' : ''}`}
              onClick={() => setActiveTab('found')}
            >
              招领启事
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="empty-state">
              <p>暂无相关信息</p>
            </div>
          ) : (
            <div>
              {filteredItems.map(item => (
                <div key={item.id} className="list-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div className="list-item-title">
                        {item.type === 'lost' ? '【寻物】' : '【招领】'}
                        {item.title}
                        {' '}{getStatusBadge(item.status)}
                      </div>
                      <p style={{ margin: '0.5rem 0', color: '#666' }}>{item.description}</p>
                      <div className="list-item-meta">
                        <span>📍 {item.location}</span>
                        <span>📞 联系方式：{item.contact}</span>
                        <span>👤 {item.author_name}</span>
                        <span>📅 {new Date(item.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                    {item.status === 'approved' && (
                      <button 
                        className="btn btn-success btn-sm"
                        onClick={() => handleClaim(item.id)}
                      >
                        标记已认领
                      </button>
                    )}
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
              <h3>发布失物招领</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>类型</label>
                  <select 
                    value={formData.type}
                    onChange={(e) => setFormData({...formData, type: e.target.value})}
                  >
                    <option value="lost">寻物启事</option>
                    <option value="found">招领启事</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>标题</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                    placeholder="请输入标题"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>描述</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    placeholder="请详细描述物品信息"
                    rows="3"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>地点</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({...formData, location: e.target.value})}
                    placeholder="丢失/发现地点"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>联系方式</label>
                  <input
                    type="text"
                    value={formData.contact}
                    onChange={(e) => setFormData({...formData, contact: e.target.value})}
                    placeholder="手机号或微信号"
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '发布中...' : '发布'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default LostFound
