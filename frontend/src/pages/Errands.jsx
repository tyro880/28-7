import React, { useState, useEffect, useCallback } from 'react'
import { fetchWithAuth, useAuth } from '../App'

function Errands({ user }) {
  const { updateUserBalance } = useAuth()
  const [activeTab, setActiveTab] = useState('hall')
  const [hallErrands, setHallErrands] = useState([])
  const [myPublished, setMyPublished] = useState([])
  const [myAccepted, setMyAccepted] = useState([])
  const [showPublishModal, setShowPublishModal] = useState(false)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [selectedErrand, setSelectedErrand] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [sseConnected, setSseConnected] = useState(false)

  const [publishForm, setPublishForm] = useState({
    title: '',
    description: '',
    type: 'express',
    pickUpLocation: '',
    deliveryLocation: '',
    reward: '',
    contact: '',
    timeoutHours: 24
  })

  useEffect(() => {
    fetchHallErrands()
    fetchMyPublished()
    fetchMyAccepted()
    setupSSE()

    return () => {
      if (window.sseSourceErrands) {
        window.sseSourceErrands.close()
      }
    }
  }, [user.id])

  const setupSSE = useCallback(() => {
    if (window.sseSourceErrands) {
      window.sseSourceErrands.close()
    }

    const sseUrl = `/api/sse/${user.id}`
    const eventSource = new EventSource(sseUrl)
    window.sseSourceErrands = eventSource

    eventSource.onopen = () => {
      console.log('跑腿SSE连接已建立')
      setSseConnected(true)
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        console.log('收到SSE消息:', data)

        if (data.type === 'new_errand') {
          setHallErrands(prev => [data.errand, ...prev])
          showToast(`新任务：${data.errand.title}`)
        } else if (data.type === 'errand_taken') {
          setHallErrands(prev => prev.filter(e => e.id !== data.errandId))
        } else if (data.type === 'errand_accepted') {
          fetchMyPublished()
          showToast(data.message)
        } else if (data.type === 'errand_accepted_self') {
          fetchMyAccepted()
          showToast(data.message)
        } else if (data.type === 'errand_completed') {
          fetchMyAccepted()
          showToast(data.message)
          if (data.newBalance !== undefined && updateUserBalance) {
            updateUserBalance(data.newBalance)
          }
        } else if (data.type === 'errand_completed_self') {
          fetchMyPublished()
          showToast(data.message)
        } else if (data.type === 'errand_cancelled') {
          fetchMyPublished()
          fetchMyAccepted()
          showToast(data.message)
        } else if (data.type === 'errand_timeout') {
          fetchHallErrands()
          fetchMyPublished()
          fetchMyAccepted()
          showToast(data.message)
        }
      } catch (err) {
        console.error('解析SSE消息失败:', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('SSE连接错误:', err)
      setSseConnected(false)
      eventSource.close()
    }
  }, [user.id, updateUserBalance])

  const showToast = (msg) => {
    setMessage(msg)
    setTimeout(() => setMessage(''), 3000)
  }

  const fetchHallErrands = async () => {
    try {
      const response = await fetchWithAuth('/api/errands')
      const data = await response.json()
      setHallErrands(data)
    } catch (err) {
      console.error('获取跑腿大厅失败:', err)
    }
  }

  const fetchMyPublished = async () => {
    try {
      const response = await fetchWithAuth('/api/students/errands/published')
      const data = await response.json()
      setMyPublished(data)
    } catch (err) {
      console.error('获取发布的任务失败:', err)
    }
  }

  const fetchMyAccepted = async () => {
    try {
      const response = await fetchWithAuth('/api/students/errands/accepted')
      const data = await response.json()
      setMyAccepted(data)
    } catch (err) {
      console.error('获取接的任务失败:', err)
    }
  }

  const handlePublish = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetchWithAuth('/api/errands', {
        method: 'POST',
        body: JSON.stringify({
          ...publishForm,
          reward: parseFloat(publishForm.reward) || 0
        })
      })
      const data = await response.json()

      if (data.success) {
        showToast(`发布成功！已扣款 ¥${publishForm.reward}`)
        if (data.newBalance !== undefined && updateUserBalance) {
          updateUserBalance(data.newBalance)
        }
        setShowPublishModal(false)
        setPublishForm({
          title: '',
          description: '',
          type: 'express',
          pickUpLocation: '',
          deliveryLocation: '',
          reward: '',
          contact: '',
          timeoutHours: 24
        })
        fetchHallErrands()
        fetchMyPublished()
      } else {
        showToast(data.message || '发布失败')
      }
    } catch (err) {
      showToast('发布失败')
    } finally {
      setLoading(false)
    }
  }

  const handleAccept = async (errand) => {
    if (window.confirm(`确认接单「${errand.title}」？赏金 ${errand.reward} 元`)) {
      try {
        const response = await fetchWithAuth(`/api/errands/${errand.id}/accept`, {
          method: 'PUT'
        })
        const data = await response.json()

        if (data.success) {
          showToast('接单成功！')
          fetchHallErrands()
          fetchMyAccepted()
          setShowDetailModal(false)
        } else {
          showToast(data.message || '接单失败')
        }
      } catch (err) {
        showToast('接单失败')
      }
    }
  }

  const handleComplete = async (errand) => {
    if (window.confirm(`确认任务「${errand.title}」已完成？确认后赏金 ${errand.reward} 元将自动结算给接单者。`)) {
      try {
        const response = await fetchWithAuth(`/api/errands/${errand.id}/complete`, {
          method: 'PUT'
        })
        const data = await response.json()

        if (data.success) {
          showToast(data.message || '确认完成')
          fetchMyPublished()
          setShowDetailModal(false)
        } else {
          showToast(data.message || '操作失败')
        }
      } catch (err) {
        showToast('操作失败')
      }
    }
  }

  const handleCancel = async (errand, reason) => {
    if (window.confirm('确认取消此任务？')) {
      try {
        const response = await fetchWithAuth(`/api/errands/${errand.id}/cancel`, {
          method: 'PUT',
          body: JSON.stringify({ reason })
        })
        const data = await response.json()

        if (data.success) {
          if (data.refunded && data.refunded > 0) {
            showToast(`任务已取消，已退款 ¥${data.refunded}`)
          } else {
            showToast('任务已取消')
          }
          if (data.newBalance !== undefined && updateUserBalance) {
            updateUserBalance(data.newBalance)
          }
          fetchHallErrands()
          fetchMyPublished()
          fetchMyAccepted()
          setShowDetailModal(false)
        } else {
          showToast(data.message || '取消失败')
        }
      } catch (err) {
        showToast('取消失败')
      }
    }
  }

  const openDetail = (errand) => {
    setSelectedErrand(errand)
    setShowDetailModal(true)
  }

  const getTypeText = (type) => {
    const types = {
      express: '取快递',
      food: '带饭',
      other: '其他'
    }
    return types[type] || type
  }

  const getTypeIcon = (type) => {
    const icons = {
      express: '📦',
      food: '🍜',
      other: '📍'
    }
    return icons[type] || '📍'
  }

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { text: '待接单', class: 'status-pending' },
      accepted: { text: '进行中', class: 'status-processing' },
      completed: { text: '已完成', class: 'status-completed' },
      cancelled: { text: '已取消', class: 'status-rejected' },
      timeout: { text: '已超时', class: 'status-rejected' }
    }
    const s = statusMap[status] || { text: status, class: '' }
    return <span className={`status-badge ${s.class}`}>{s.text}</span>
  }

  const renderErrandCard = (errand, showActions = false) => {
    const isPublisher = errand.publisher_id === user.id
    const isAccepter = errand.accepter_id === user.id

    return (
      <div key={errand.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => openDetail(errand)}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <div className="list-item-title">
              {getTypeIcon(errand.type)} {errand.title}
              {' '}{getStatusBadge(errand.status)}
              <span style={{ 
                marginLeft: '0.5rem', 
                color: '#28a745', 
                fontWeight: 'bold',
                fontSize: '1.1rem'
              }}>
                ¥{errand.reward}
              </span>
            </div>
            <p style={{ margin: '0.5rem 0', color: '#666' }}>{errand.description}</p>
            <div className="list-item-meta">
              <span>📤 取货：{errand.pick_up_location}</span>
              <span>📥 送货：{errand.delivery_location}</span>
              <span>👤 发布者：{errand.publisher_name}</span>
              <span>📅 {new Date(errand.created_at).toLocaleString()}</span>
            </div>
            {errand.status === 'accepted' && (
              <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#e7f3ff', borderRadius: '4px', fontSize: '0.875rem' }}>
                <strong>接单者：</strong>{errand.accepter_name}
                {(isPublisher || isAccepter) && (
                  <span style={{ marginLeft: '1rem' }}>
                    <strong>联系方式：</strong>{errand.contact}
                  </span>
                )}
              </div>
            )}
          </div>
          {showActions && (
            <div className="btn-group" onClick={(e) => e.stopPropagation()}>
              {errand.status === 'pending' && !isPublisher && (
                <button 
                  className="btn btn-success btn-sm"
                  onClick={() => handleAccept(errand)}
                >
                  接单
                </button>
              )}
              {errand.status === 'accepted' && isPublisher && (
                <button 
                  className="btn btn-primary btn-sm"
                  onClick={() => handleComplete(errand)}
                >
                  确认完成
                </button>
              )}
              {(errand.status === 'pending' || errand.status === 'accepted') && (isPublisher || isAccepter) && (
                <button 
                  className="btn btn-danger btn-sm"
                  onClick={() => handleCancel(errand)}
                >
                  取消
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  const renderList = (errands, emptyText, showActions = true) => {
    if (errands.length === 0) {
      return (
        <div className="empty-state">
          <p>{emptyText}</p>
        </div>
      )
    }
    return (
      <div>
        {errands.map(errand => renderErrandCard(errand, showActions))}
      </div>
    )
  }

  return (
    <div>
      {message && <div className="message message-success">{message}</div>}

      <div className="card">
        <div className="card-header">
          <h3>校园跑腿</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {sseConnected && (
              <span style={{ fontSize: '0.875rem', color: '#28a745' }}>
                ● 实时更新中
              </span>
            )}
            <button className="btn btn-primary btn-sm" onClick={() => setShowPublishModal(true)}>
              发布跑腿
            </button>
          </div>
        </div>
        <div className="card-body">
          <div className="tabs" style={{ marginBottom: '1.5rem' }}>
            <div 
              className={`tab ${activeTab === 'hall' ? 'active' : ''}`}
              onClick={() => { setActiveTab('hall'); fetchHallErrands(); }}
            >
              跑腿大厅 ({hallErrands.length})
            </div>
            <div 
              className={`tab ${activeTab === 'published' ? 'active' : ''}`}
              onClick={() => { setActiveTab('published'); fetchMyPublished(); }}
            >
              我发布的 ({myPublished.length})
            </div>
            <div 
              className={`tab ${activeTab === 'accepted' ? 'active' : ''}`}
              onClick={() => { setActiveTab('accepted'); fetchMyAccepted(); }}
            >
              我接的 ({myAccepted.length})
            </div>
          </div>

          {activeTab === 'hall' && renderList(hallErrands, '暂无待接任务，快去发布一个吧！', true)}
          {activeTab === 'published' && renderList(myPublished, '您还没有发布任何任务', false)}
          {activeTab === 'accepted' && renderList(myAccepted, '您还没有接任何任务', false)}
        </div>
      </div>

      {showPublishModal && (
        <div className="modal-overlay" onClick={() => setShowPublishModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>发布跑腿任务</h3>
              <button className="modal-close" onClick={() => setShowPublishModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handlePublish}>
                <div className="form-group">
                  <label>任务类型</label>
                  <select 
                    value={publishForm.type}
                    onChange={(e) => setPublishForm({...publishForm, type: e.target.value})}
                  >
                    <option value="express">取快递</option>
                    <option value="food">带饭</option>
                    <option value="other">其他</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>任务标题</label>
                  <input
                    type="text"
                    value={publishForm.title}
                    onChange={(e) => setPublishForm({...publishForm, title: e.target.value})}
                    placeholder="简要描述任务，如：帮取菜鸟驿站快递"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>详细描述</label>
                  <textarea
                    value={publishForm.description}
                    onChange={(e) => setPublishForm({...publishForm, description: e.target.value})}
                    placeholder="详细描述任务要求，如：快递大小、特殊要求等"
                    rows="3"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>取货地址</label>
                  <input
                    type="text"
                    value={publishForm.pickUpLocation}
                    onChange={(e) => setPublishForm({...publishForm, pickUpLocation: e.target.value})}
                    placeholder="如：菜鸟驿站、食堂窗口等"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>送货地址</label>
                  <input
                    type="text"
                    value={publishForm.deliveryLocation}
                    onChange={(e) => setPublishForm({...publishForm, deliveryLocation: e.target.value})}
                    placeholder="如：宿舍1号楼302室"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>赏金（元）</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={publishForm.reward}
                    onChange={(e) => setPublishForm({...publishForm, reward: e.target.value})}
                    placeholder={`愿意支付的酬劳（当前余额: ¥${user.balance !== undefined ? user.balance.toFixed(2) : '--'}）`}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>联系方式</label>
                  <input
                    type="text"
                    value={publishForm.contact}
                    onChange={(e) => setPublishForm({...publishForm, contact: e.target.value})}
                    placeholder="手机号或微信号，接单后对方可见"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>超时时间（小时）</label>
                  <select 
                    value={publishForm.timeoutHours}
                    onChange={(e) => setPublishForm({...publishForm, timeoutHours: parseInt(e.target.value)})}
                  >
                    <option value="1">1小时</option>
                    <option value="2">2小时</option>
                    <option value="4">4小时</option>
                    <option value="8">8小时</option>
                    <option value="12">12小时</option>
                    <option value="24">24小时</option>
                    <option value="48">48小时</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '发布中...' : '发布任务'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {showDetailModal && selectedErrand && (
        <div className="modal-overlay" onClick={() => setShowDetailModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>任务详情</h3>
              <button className="modal-close" onClick={() => setShowDetailModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h4 style={{ margin: 0 }}>
                    {getTypeIcon(selectedErrand.type)} {selectedErrand.title}
                  </h4>
                  <div>
                    {getStatusBadge(selectedErrand.status)}
                    <span style={{ 
                      marginLeft: '0.5rem', 
                      color: '#28a745', 
                      fontWeight: 'bold',
                      fontSize: '1.25rem'
                    }}>
                      ¥{selectedErrand.reward}
                    </span>
                  </div>
                </div>
                <p style={{ margin: '0.5rem 0', color: '#666' }}>{selectedErrand.description}</p>
              </div>

              <div className="form-group">
                <label>任务类型</label>
                <div>{getTypeText(selectedErrand.type)}</div>
              </div>
              <div className="form-group">
                <label>取货地址</label>
                <div>📍 {selectedErrand.pick_up_location}</div>
              </div>
              <div className="form-group">
                <label>送货地址</label>
                <div>📥 {selectedErrand.delivery_location}</div>
              </div>
              <div className="form-group">
                <label>发布者</label>
                <div>👤 {selectedErrand.publisher_name}</div>
              </div>
              <div className="form-group">
                <label>发布时间</label>
                <div>📅 {new Date(selectedErrand.created_at).toLocaleString()}</div>
              </div>

              {selectedErrand.status === 'accepted' && (
                <>
                  <div className="form-group">
                    <label>接单者</label>
                    <div>🤝 {selectedErrand.accepter_name}</div>
                  </div>
                  <div className="form-group">
                    <label>接单时间</label>
                    <div>⏰ {new Date(selectedErrand.accepted_at).toLocaleString()}</div>
                  </div>
                  {(selectedErrand.publisher_id === user.id || selectedErrand.accepter_id === user.id) && (
                    <div className="form-group">
                      <label>联系方式</label>
                      <div style={{ fontWeight: 'bold', color: '#dc3545' }}>
                        📞 {selectedErrand.contact}
                      </div>
                    </div>
                  )}
                </>
              )}

              {selectedErrand.status === 'completed' && (
                <div className="form-group">
                  <label>完成时间</label>
                  <div>✅ {new Date(selectedErrand.completed_at).toLocaleString()}</div>
                </div>
              )}

              <div className="form-group">
                <label>超时设置</label>
                <div>⏱️ {selectedErrand.timeout_hours} 小时</div>
              </div>

              {selectedErrand.publisher_remark && (
                <div className="form-group">
                  <label>备注</label>
                  <div>{selectedErrand.publisher_remark}</div>
                </div>
              )}

              <div className="btn-group" style={{ marginTop: '1rem' }}>
                {selectedErrand.status === 'pending' && selectedErrand.publisher_id !== user.id && (
                  <button 
                    className="btn btn-success"
                    onClick={() => handleAccept(selectedErrand)}
                  >
                    立即接单
                  </button>
                )}
                {selectedErrand.status === 'accepted' && selectedErrand.publisher_id === user.id && (
                  <button 
                    className="btn btn-primary"
                    onClick={() => handleComplete(selectedErrand)}
                  >
                    确认完成
                  </button>
                )}
                {(selectedErrand.status === 'pending' || selectedErrand.status === 'accepted') && 
                 (selectedErrand.publisher_id === user.id || selectedErrand.accepter_id === user.id) && (
                  <button 
                    className="btn btn-danger"
                    onClick={() => handleCancel(selectedErrand)}
                  >
                    取消任务
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Errands
