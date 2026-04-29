import React, { useState, useEffect, useCallback } from 'react'
import { fetchWithAuth } from '../App'

function Admin({ user }) {
  const [activeSection, setActiveSection] = useState('lostFound')
  const [lostFoundItems, setLostFoundItems] = useState([])
  const [activities, setActivities] = useState([])
  const [repairs, setRepairs] = useState([])
  const [repairStats, setRepairStats] = useState({ byStatus: [], total: 0, avgRating: 0, ratedCount: 0 })
  const [recentRatings, setRecentRatings] = useState([])
  const [maintainers, setMaintainers] = useState([])
  const [errands, setErrands] = useState([])
  const [errandStats, setErrandStats] = useState({
    byStatus: [],
    statusMap: {},
    total: 0,
    totalReward: 0,
    todayCount: 0,
    todayCompleted: 0,
    timeoutCount: 0,
    timeoutErrands: []
  })
  const [showActivityModal, setShowActivityModal] = useState(false)
  const [showRepairModal, setShowRepairModal] = useState(false)
  const [showActivityDetailModal, setShowActivityDetailModal] = useState(false)
  const [showErrandDetailModal, setShowErrandDetailModal] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState(null)
  const [selectedActivityRegistrations, setSelectedActivityRegistrations] = useState([])
  const [selectedRepair, setSelectedRepair] = useState(null)
  const [selectedErrand, setSelectedErrand] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const [activityForm, setActivityForm] = useState({
    title: '',
    description: '',
    location: '',
    startTime: '',
    endTime: '',
    maxParticipants: 50
  })

  const [repairUpdate, setRepairUpdate] = useState({
    status: 'processing',
    adminRemark: '',
    assignedMaintainerId: ''
  })

  useEffect(() => {
    fetchLostFound()
    fetchActivities()
    fetchRepairs()
    fetchRepairStats()
    fetchRecentRatings()
    fetchMaintainers()
    fetchErrands()
    fetchErrandStats()
    setupSSE()
    return () => {
      if (window.sseSourceAdmin) {
        window.sseSourceAdmin.close()
      }
    }
  }, [])

  const setupSSE = useCallback(() => {
    if (window.sseSourceAdmin) {
      window.sseSourceAdmin.close()
    }

    const sseUrl = `/api/sse/${user.id}`
    const eventSource = new EventSource(sseUrl)
    window.sseSourceAdmin = eventSource

    eventSource.onopen = () => {
      console.log('管理员SSE连接已建立')
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        console.log('管理员收到SSE消息:', data)
      } catch (err) {
        console.error('解析SSE消息失败:', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('管理员SSE连接错误:', err)
      eventSource.close()
    }
  }, [user.id])

  const fetchMaintainers = async () => {
    try {
      const response = await fetch('/api/maintainers')
      const data = await response.json()
      setMaintainers(data)
    } catch (err) {
      console.error('获取维修人员列表失败:', err)
    }
  }

  const fetchLostFound = async () => {
    try {
      const response = await fetch('/api/admin/lost-found')
      const data = await response.json()
      setLostFoundItems(data)
    } catch (err) {
      console.error('获取数据失败:', err)
    }
  }

  const fetchActivities = async () => {
    try {
      const response = await fetch('/api/admin/activities/stats')
      const data = await response.json()
      setActivities(data)
    } catch (err) {
      console.error('获取活动失败:', err)
    }
  }

  const fetchRepairs = async () => {
    try {
      const response = await fetch('/api/repairs')
      const data = await response.json()
      setRepairs(data)
    } catch (err) {
      console.error('获取报修失败:', err)
    }
  }

  const fetchRepairStats = async () => {
    try {
      const response = await fetch('/api/admin/repairs/stats')
      const data = await response.json()
      setRepairStats(data)
    } catch (err) {
      console.error('获取统计失败:', err)
    }
  }

  const fetchRecentRatings = async () => {
    try {
      const response = await fetch('/api/admin/repairs/recent-ratings')
      const data = await response.json()
      setRecentRatings(data)
    } catch (err) {
      console.error('获取最近评价失败:', err)
    }
  }

  const fetchActivityRegistrations = async (activityId) => {
    try {
      const response = await fetch(`/api/admin/activities/${activityId}/registrations`)
      const data = await response.json()
      setSelectedActivityRegistrations(data)
    } catch (err) {
      console.error('获取活动报名列表失败:', err)
    }
  }

  const fetchErrands = async () => {
    try {
      const response = await fetchWithAuth('/api/admin/errands')
      const data = await response.json()
      setErrands(data)
    } catch (err) {
      console.error('获取跑腿列表失败:', err)
    }
  }

  const fetchErrandStats = async () => {
    try {
      const response = await fetchWithAuth('/api/admin/errands/stats')
      const data = await response.json()
      setErrandStats(data)
    } catch (err) {
      console.error('获取跑腿统计失败:', err)
    }
  }

  const handleApprove = async (id, status) => {
    try {
      await fetch(`/api/admin/lost-found/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      fetchLostFound()
      setMessage(status === 'approved' ? '已通过审核' : '已拒绝')
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      console.error('操作失败:', err)
    }
  }

  const handleCreateActivity = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...activityForm,
          createdBy: user.id
        })
      })
      const data = await response.json()

      if (data.success) {
        setMessage('活动发布成功！')
        setShowActivityModal(false)
        setActivityForm({
          title: '',
          description: '',
          location: '',
          startTime: '',
          endTime: '',
          maxParticipants: 50
        })
        fetchActivities()
        setTimeout(() => setMessage(''), 3000)
      }
    } catch (err) {
      setMessage('发布失败')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateRepair = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (repairUpdate.assignedMaintainerId && !selectedRepair.assigned_to) {
        const maintainer = maintainers.find(m => m.id === parseInt(repairUpdate.assignedMaintainerId))
        if (maintainer) {
          const assignResponse = await fetch(`/api/admin/repairs/${selectedRepair.id}/assign`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              maintainerId: maintainer.id,
              maintainerName: maintainer.name
            })
          })
          const assignData = await assignResponse.json()
          
          if (!assignData.success) {
            setMessage(assignData.message || '派单失败')
            setTimeout(() => setMessage(''), 3000)
            setLoading(false)
            return
          }
        }
      }

      await fetch(`/api/admin/repairs/${selectedRepair.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: repairUpdate.status,
          adminRemark: repairUpdate.adminRemark
        })
      })
      setMessage('状态更新成功！')
      setShowRepairModal(false)
      fetchRepairs()
      fetchRepairStats()
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage('更新失败')
    } finally {
      setLoading(false)
    }
  }

  const openRepairModal = (repair) => {
    setSelectedRepair(repair)
    setRepairUpdate({
      status: repair.status === 'pending' ? 'processing' : repair.status,
      adminRemark: repair.admin_remark || '',
      assignedMaintainerId: repair.assigned_to ? repair.assigned_to.toString() : ''
    })
    setShowRepairModal(true)
  }

  const openActivityDetail = async (activity) => {
    setSelectedActivity(activity)
    await fetchActivityRegistrations(activity.id)
    setShowActivityDetailModal(true)
  }

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { text: '待审核', class: 'status-pending' },
      approved: { text: '已通过', class: 'status-approved' },
      rejected: { text: '已拒绝', class: 'status-rejected' },
      claimed: { text: '已认领', class: 'status-claimed' },
      processing: { text: '处理中', class: 'status-processing' },
      completed: { text: '已完成', class: 'status-completed' }
    }
    const s = statusMap[status] || { text: status, class: '' }
    return <span className={`status-badge ${s.class}`}>{s.text}</span>
  }

  const getStatsByStatus = (status) => {
    const stat = repairStats.byStatus.find(s => s.status === status)
    return stat ? stat.count : 0
  }

  const renderStars = (count, max = 5) => {
    return (
      <span style={{ color: '#ffc107' }}>
        {'★'.repeat(count)}{'☆'.repeat(max - count)}
      </span>
    )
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

  const getErrandTypeText = (type) => {
    const types = {
      express: '取快递',
      food: '带饭',
      other: '其他'
    }
    return types[type] || type
  }

  const getErrandTypeIcon = (type) => {
    const icons = {
      express: '📦',
      food: '🍜',
      other: '📍'
    }
    return icons[type] || '📍'
  }

  const getErrandStatusBadge = (status) => {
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

  const openErrandDetail = (errand) => {
    setSelectedErrand(errand)
    setShowErrandDetailModal(true)
  }

  const pendingCount = lostFoundItems.filter(i => i.status === 'pending').length

  const checkedInCount = selectedActivityRegistrations.filter(r => r.is_checked_in).length
  const notCheckedInCount = selectedActivityRegistrations.filter(r => !r.is_checked_in).length

  return (
    <div>
      {message && <div className="message message-success">{message}</div>}

      <div className="tabs" style={{ marginBottom: '1.5rem' }}>
        <div 
          className={`tab ${activeSection === 'lostFound' ? 'active' : ''}`}
          onClick={() => setActiveSection('lostFound')}
        >
          失物招领审核 {pendingCount > 0 && <span style={{ color: '#dc3545' }}>({pendingCount})</span>}
        </div>
        <div 
          className={`tab ${activeSection === 'activities' ? 'active' : ''}`}
          onClick={() => setActiveSection('activities')}
        >
          活动管理
        </div>
        <div 
          className={`tab ${activeSection === 'repairs' ? 'active' : ''}`}
          onClick={() => setActiveSection('repairs')}
        >
          报修管理
        </div>
        <div 
          className={`tab ${activeSection === 'errands' ? 'active' : ''}`}
          onClick={() => { setActiveSection('errands'); fetchErrands(); fetchErrandStats(); }}
        >
          跑腿管理 {errandStats.timeoutCount > 0 && <span style={{ color: '#dc3545' }}>({errandStats.timeoutCount}超时)</span>}
        </div>
      </div>

      {activeSection === 'lostFound' && (
        <div className="card">
          <div className="card-header">
            <h3>失物招领审核</h3>
          </div>
          <div className="card-body">
            {lostFoundItems.length === 0 ? (
              <div className="empty-state">
                <p>暂无失物招领信息</p>
              </div>
            ) : (
              <div>
                {lostFoundItems.map(item => (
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
                          <span>📞 {item.contact}</span>
                          <span>👤 {item.author_name}</span>
                          <span>📅 {new Date(item.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                      {item.status === 'pending' && (
                        <div className="btn-group">
                          <button 
                            className="btn btn-success btn-sm"
                            onClick={() => handleApprove(item.id, 'approved')}
                          >
                            通过
                          </button>
                          <button 
                            className="btn btn-danger btn-sm"
                            onClick={() => handleApprove(item.id, 'rejected')}
                          >
                            拒绝
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'activities' && (
        <div>
          <div className="card">
            <div className="card-header">
              <h3>活动管理</h3>
              <button className="btn btn-primary btn-sm" onClick={() => setShowActivityModal(true)}>
                发布活动
              </button>
            </div>
            <div className="card-body">
              {activities.length === 0 ? (
                <div className="empty-state">
                  <p>暂无活动</p>
                </div>
              ) : (
                <div className="grid grid-2">
                  {activities.map(activity => (
                    <div key={activity.id} className="card">
                      <div className="card-header">
                        <h4 style={{ margin: 0 }}>{activity.title}</h4>
                      </div>
                      <div className="card-body">
                        <p style={{ marginBottom: '1rem', color: '#666' }}>
                          {activity.description}
                        </p>
                        <div className="list-item-meta">
                          <span>📍 {activity.location}</span>
                          <span>📅 {new Date(activity.start_time).toLocaleString()}</span>
                          <span>👥 报名：{activity.current_participants}/{activity.max_participants}</span>
                        </div>
                        <div style={{ 
                          marginTop: '1rem', 
                          padding: '0.75rem', 
                          background: '#f8f9fa', 
                          borderRadius: '4px' 
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontWeight: 'bold' }}>签到率</span>
                            <span style={{ 
                              fontSize: '1.25rem', 
                              fontWeight: 'bold',
                              color: activity.checkin_rate >= 80 ? '#28a745' : activity.checkin_rate >= 50 ? '#ffc107' : '#dc3545'
                            }}>
                              {activity.checkin_rate}%
                            </span>
                          </div>
                          <div style={{ 
                            marginTop: '0.5rem', 
                            background: '#e9ecef', 
                            borderRadius: '4px', 
                            height: '8px',
                            overflow: 'hidden'
                          }}>
                            <div style={{ 
                              width: `${activity.checkin_rate}%`, 
                              height: '100%',
                              background: activity.checkin_rate >= 80 ? '#28a745' : activity.checkin_rate >= 50 ? '#ffc107' : '#dc3545',
                              transition: 'width 0.3s'
                            }}></div>
                          </div>
                          <div style={{ 
                            marginTop: '0.5rem', 
                            fontSize: '0.875rem', 
                            color: '#666',
                            display: 'flex',
                            justifyContent: 'space-between'
                          }}>
                            <span>已签到：{activity.checked_in_count || 0} 人</span>
                            <span>未签到：{(activity.total_registrations || 0) - (activity.checked_in_count || 0)} 人</span>
                          </div>
                        </div>
                        <div className="btn-group" style={{ marginTop: '1rem' }}>
                          <button 
                            className="btn btn-info btn-sm"
                            onClick={() => openActivityDetail(activity)}
                          >
                            查看签到详情
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSection === 'repairs' && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: '1.5rem' }}>
            <div className="stats-card">
              <div className="number">{repairStats.total}</div>
              <div className="label">总报修数</div>
            </div>
            <div className="stats-card">
              <div className="number" style={{ color: '#ffc107' }}>
                {getStatsByStatus('pending') + getStatsByStatus('processing')}
              </div>
              <div className="label">待处理/处理中</div>
            </div>
            <div className="stats-card">
              <div className="number" style={{ color: '#28a745' }}>
                {getStatsByStatus('completed')}
              </div>
              <div className="label">已完成</div>
            </div>
            <div className="stats-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <span className="number" style={{ color: '#6f42c1', margin: 0 }}>
                  {repairStats.avgRating > 0 ? repairStats.avgRating : '-'}
                </span>
                {repairStats.avgRating > 0 && (
                  <span style={{ fontSize: '1.25rem' }}>
                    {renderStars(Math.round(repairStats.avgRating))}
                  </span>
                )}
              </div>
              <div className="label" style={{ margin: 0 }}>
                平均评分
                <span style={{ fontSize: '0.75rem', color: '#666', display: 'block', marginTop: '0.25rem' }}>
                  ({repairStats.ratedCount} 条评价)
                </span>
              </div>
            </div>
          </div>

          {recentRatings.length > 0 && (
            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div className="card-header">
                <h3>最近评价</h3>
              </div>
              <div className="card-body">
                <div style={{ display: 'grid', gap: '1rem' }}>
                  {recentRatings.slice(0, 5).map(rating => (
                    <div key={rating.id} style={{ 
                      padding: '1rem', 
                      background: '#f8f9fa', 
                      borderRadius: '4px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>{rating.title}</strong>
                          <span style={{ marginLeft: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                            - {rating.reporter_name}
                          </span>
                        </div>
                        <div>
                          {renderStars(rating.rating)}
                        </div>
                      </div>
                      {rating.comment && (
                        <p style={{ margin: '0.5rem 0 0 0', color: '#666', fontSize: '0.875rem' }}>
                          "{rating.comment}"
                        </p>
                      )}
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.75rem', color: '#999' }}>
                        {new Date(rating.rated_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <h3>报修列表</h3>
            </div>
            <div className="card-body">
              {repairs.length === 0 ? (
                <div className="empty-state">
                  <p>暂无报修</p>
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
                            {repair.rating && (
                              <span style={{ marginLeft: '0.5rem' }}>
                                {renderStars(repair.rating)}
                              </span>
                            )}
                          </div>
                          <p style={{ margin: '0.5rem 0', color: '#666' }}>{repair.description}</p>
                          <div className="list-item-meta">
                            <span>🖥️ {getDeviceTypeText(repair.device_type)}</span>
                            <span>📍 {repair.location}</span>
                            <span>👤 {repair.reporter_name}</span>
                            <span>📅 {new Date(repair.created_at).toLocaleString()}</span>
                          </div>
                          {repair.admin_remark && (
                            <div style={{ 
                              marginTop: '0.5rem', 
                              padding: '0.5rem', 
                              background: '#f8f9fa', 
                              borderRadius: '4px',
                              fontSize: '0.875rem'
                            }}>
                              <strong>回复：</strong>{repair.admin_remark}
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
                              <strong>学生评价：</strong>{renderStars(repair.rating)} - {repair.comment}
                            </div>
                          )}
                        </div>
                        <button 
                          className="btn btn-info btn-sm"
                          onClick={() => openRepairModal(repair)}
                        >
                          处理
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSection === 'errands' && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: '1.5rem' }}>
            <div className="stats-card">
              <div className="number">{errandStats.total}</div>
              <div className="label">总任务数</div>
            </div>
            <div className="stats-card">
              <div className="number" style={{ color: '#28a745' }}>
                {errandStats.statusMap?.completed || 0}
              </div>
              <div className="label">已完成</div>
            </div>
            <div className="stats-card">
              <div className="number" style={{ color: '#ffc107' }}>
                {(errandStats.statusMap?.pending || 0) + (errandStats.statusMap?.accepted || 0)}
              </div>
              <div className="label">进行中</div>
            </div>
            <div className="stats-card">
              <div className="number" style={{ color: '#28a745' }}>
                ¥{errandStats.totalReward}
              </div>
              <div className="label">总赏金</div>
            </div>
          </div>

          <div className="grid grid-4" style={{ marginBottom: '1.5rem' }}>
            <div className="stats-card" style={{ background: '#e7f3ff' }}>
              <div className="number" style={{ color: '#007bff' }}>{errandStats.todayCount}</div>
              <div className="label">今日发布</div>
            </div>
            <div className="stats-card" style={{ background: '#d4edda' }}>
              <div className="number" style={{ color: '#28a745' }}>{errandStats.todayCompleted}</div>
              <div className="label">今日完成</div>
            </div>
            <div className="stats-card" style={{ background: '#f8d7da' }}>
              <div className="number" style={{ color: '#dc3545' }}>{errandStats.timeoutCount}</div>
              <div className="label">超时任务</div>
            </div>
            <div className="stats-card" style={{ background: '#fff3cd' }}>
              <div className="number" style={{ color: '#856404' }}>{errandStats.statusMap?.cancelled || 0}</div>
              <div className="label">已取消</div>
            </div>
          </div>

          {errandStats.timeoutErrands && errandStats.timeoutErrands.length > 0 && (
            <div className="card" style={{ marginBottom: '1.5rem', borderLeft: '4px solid #dc3545' }}>
              <div className="card-header" style={{ background: '#fff5f5' }}>
                <h3 style={{ color: '#dc3545', margin: 0 }}>⚠️ 超时未完成的任务 ({errandStats.timeoutErrands.length})</h3>
              </div>
              <div className="card-body">
                <div>
                  {errandStats.timeoutErrands.map(errand => (
                    <div key={errand.id} className="list-item" style={{ background: '#fff5f5', cursor: 'pointer' }} onClick={() => openErrandDetail(errand)}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div className="list-item-title">
                            {getErrandTypeIcon(errand.type)} {errand.title}
                            {' '}{getErrandStatusBadge(errand.status)}
                            <span style={{ marginLeft: '0.5rem', color: '#28a745', fontWeight: 'bold' }}>¥{errand.reward}</span>
                          </div>
                          <div className="list-item-meta">
                            <span>👤 发布者：{errand.publisher_name}</span>
                            {errand.accepter_name && <span>🤝 接单者：{errand.accepter_name}</span>}
                            <span>📅 发布时间：{new Date(errand.created_at).toLocaleString()}</span>
                            <span style={{ color: '#dc3545' }}>⏰ 已超时 {errand.timeout_hours} 小时</span>
                          </div>
                        </div>
                        <button 
                          className="btn btn-info btn-sm"
                          onClick={(e) => { e.stopPropagation(); openErrandDetail(errand); }}
                        >
                          查看详情
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <h3>全部跑腿任务</h3>
              <button 
                className="btn btn-primary btn-sm" 
                onClick={() => { fetchErrands(); fetchErrandStats(); }}
              >
                刷新
              </button>
            </div>
            <div className="card-body">
              {errands.length === 0 ? (
                <div className="empty-state">
                  <p>暂无跑腿任务</p>
                </div>
              ) : (
                <div>
                  {errands.map(errand => (
                    <div key={errand.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => openErrandDetail(errand)}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div className="list-item-title">
                            {getErrandTypeIcon(errand.type)} {errand.title}
                            {' '}{getErrandStatusBadge(errand.status)}
                            <span style={{ marginLeft: '0.5rem', color: '#28a745', fontWeight: 'bold', fontSize: '1.1rem' }}>
                              ¥{errand.reward}
                            </span>
                          </div>
                          <p style={{ margin: '0.5rem 0', color: '#666' }}>{errand.description}</p>
                          <div className="list-item-meta">
                            <span>📤 取货：{errand.pick_up_location}</span>
                            <span>📥 送货：{errand.delivery_location}</span>
                            <span>👤 发布者：{errand.publisher_name}</span>
                            {errand.accepter_name && <span>🤝 接单者：{errand.accepter_name}</span>}
                            <span>📅 {new Date(errand.created_at).toLocaleString()}</span>
                          </div>
                        </div>
                        <button 
                          className="btn btn-info btn-sm"
                          onClick={(e) => { e.stopPropagation(); openErrandDetail(errand); }}
                        >
                          详情
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showActivityModal && (
        <div className="modal-overlay" onClick={() => setShowActivityModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>发布活动</h3>
              <button className="modal-close" onClick={() => setShowActivityModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleCreateActivity}>
                <div className="form-group">
                  <label>活动标题</label>
                  <input
                    type="text"
                    value={activityForm.title}
                    onChange={(e) => setActivityForm({...activityForm, title: e.target.value})}
                    placeholder="活动标题"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>活动描述</label>
                  <textarea
                    value={activityForm.description}
                    onChange={(e) => setActivityForm({...activityForm, description: e.target.value})}
                    placeholder="活动详情"
                    rows="3"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>活动地点</label>
                  <input
                    type="text"
                    value={activityForm.location}
                    onChange={(e) => setActivityForm({...activityForm, location: e.target.value})}
                    placeholder="活动地点"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>开始时间</label>
                  <input
                    type="datetime-local"
                    value={activityForm.startTime}
                    onChange={(e) => setActivityForm({...activityForm, startTime: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>结束时间</label>
                  <input
                    type="datetime-local"
                    value={activityForm.endTime}
                    onChange={(e) => setActivityForm({...activityForm, endTime: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>最大报名人数</label>
                  <input
                    type="number"
                    value={activityForm.maxParticipants}
                    onChange={(e) => setActivityForm({...activityForm, maxParticipants: parseInt(e.target.value)})}
                    min="1"
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '发布中...' : '发布活动'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {showActivityDetailModal && selectedActivity && (
        <div className="modal-overlay" onClick={() => setShowActivityDetailModal(false)}>
          <div className="modal" style={{ maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{selectedActivity.title} - 签到详情</h3>
              <button className="modal-close" onClick={() => setShowActivityDetailModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: '1fr 1fr', 
                gap: '1rem', 
                marginBottom: '1.5rem' 
              }}>
                <div style={{ 
                  padding: '1rem', 
                  background: '#d4edda', 
                  borderRadius: '4px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#155724' }}>
                    {checkedInCount}
                  </div>
                  <div style={{ color: '#155724' }}>已签到</div>
                </div>
                <div style={{ 
                  padding: '1rem', 
                  background: '#fff3cd', 
                  borderRadius: '4px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#856404' }}>
                    {notCheckedInCount}
                  </div>
                  <div style={{ color: '#856404' }}>未签到</div>
                </div>
              </div>

              {checkedInCount > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem 0', color: '#155724' }}>
                    ✓ 已签到人员 ({checkedInCount})
                  </h4>
                  <div style={{ 
                    maxHeight: '200px', 
                    overflowY: 'auto',
                    border: '1px solid #c3e6cb',
                    borderRadius: '4px'
                  }}>
                    {selectedActivityRegistrations.filter(r => r.is_checked_in).map(reg => (
                      <div key={reg.id} style={{ 
                        padding: '0.75rem 1rem', 
                        borderBottom: '1px solid #c3e6cb',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <div>
                          <strong>{reg.student_name}</strong>
                          <span style={{ marginLeft: '0.5rem', color: '#666', fontSize: '0.875rem' }}>
                            签到码：{reg.checkin_code}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.875rem', color: '#666' }}>
                          {new Date(reg.checked_in_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {notCheckedInCount > 0 && (
                <div>
                  <h4 style={{ margin: '0 0 0.5rem 0', color: '#856404' }}>
                    ⏳ 未签到人员 ({notCheckedInCount})
                  </h4>
                  <div style={{ 
                    maxHeight: '200px', 
                    overflowY: 'auto',
                    border: '1px solid #ffeeba',
                    borderRadius: '4px'
                  }}>
                    {selectedActivityRegistrations.filter(r => !r.is_checked_in).map(reg => (
                      <div key={reg.id} style={{ 
                        padding: '0.75rem 1rem', 
                        borderBottom: '1px solid #ffeeba',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <div>
                          <strong>{reg.student_name}</strong>
                          <span style={{ marginLeft: '0.5rem', color: '#666', fontSize: '0.875rem' }}>
                            签到码：{reg.checkin_code}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.875rem', color: '#666' }}>
                          报名时间：{new Date(reg.registered_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedActivityRegistrations.length === 0 && (
                <div className="empty-state">
                  <p>暂无报名人员</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showRepairModal && selectedRepair && (
        <div className="modal-overlay" onClick={() => setShowRepairModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>处理报修</h3>
              <button className="modal-close" onClick={() => setShowRepairModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
                <p><strong>标题：</strong>{selectedRepair.title}</p>
                <p><strong>描述：</strong>{selectedRepair.description}</p>
                <p><strong>报修人：</strong>{selectedRepair.reporter_name}</p>
                <p><strong>当前状态：</strong>{getStatusBadge(selectedRepair.status)}</p>
                {selectedRepair.assigned_to_name && (
                  <p><strong>已指派维修人员：</strong>{selectedRepair.assigned_to_name}</p>
                )}
                {selectedRepair.current_progress && selectedRepair.current_progress !== 'pending' && (
                  <p><strong>当前进度：</strong>
                    <span className={`status-badge status-${selectedRepair.current_progress}`}>
                      {selectedRepair.current_progress === 'arrived' ? '已到达' : 
                       selectedRepair.current_progress === 'repairing' ? '维修中' : 
                       selectedRepair.current_progress === 'completed' ? '已完成' : 
                       selectedRepair.current_progress === 'assigned' ? '已指派' : selectedRepair.current_progress}
                    </span>
                  </p>
                )}
                {selectedRepair.rating && (
                  <p>
                    <strong>学生评价：</strong>
                    {renderStars(selectedRepair.rating)}
                    {selectedRepair.comment && ` - ${selectedRepair.comment}`}
                  </p>
                )}
              </div>
              <form onSubmit={handleUpdateRepair}>
                {!selectedRepair.assigned_to && maintainers.length > 0 && (
                  <div className="form-group">
                    <label>指派维修人员</label>
                    <select 
                      value={repairUpdate.assignedMaintainerId}
                      onChange={(e) => setRepairUpdate({...repairUpdate, assignedMaintainerId: e.target.value})}
                    >
                      <option value="">-- 请选择维修人员 --</option>
                      {maintainers.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="form-group">
                  <label>更新状态</label>
                  <select 
                    value={repairUpdate.status}
                    onChange={(e) => setRepairUpdate({...repairUpdate, status: e.target.value})}
                  >
                    {!selectedRepair.assigned_to && <option value="pending">待处理</option>}
                    <option value="assigned">已指派</option>
                    <option value="processing">处理中</option>
                    <option value="completed">已完成</option>
                    <option value="rejected">已拒绝</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>管理员回复（可选）</label>
                  <textarea
                    value={repairUpdate.adminRemark}
                    onChange={(e) => setRepairUpdate({...repairUpdate, adminRemark: e.target.value})}
                    placeholder="输入回复内容..."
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

      {showErrandDetailModal && selectedErrand && (
        <div className="modal-overlay" onClick={() => setShowErrandDetailModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>任务详情</h3>
              <button className="modal-close" onClick={() => setShowErrandDetailModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '1rem', padding: '1rem', background: '#f8f9fa', borderRadius: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h4 style={{ margin: 0 }}>
                    {getErrandTypeIcon(selectedErrand.type)} {selectedErrand.title}
                  </h4>
                  <div>
                    {getErrandStatusBadge(selectedErrand.status)}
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
                <div>{getErrandTypeText(selectedErrand.type)}</div>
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
                <label>联系方式</label>
                <div style={{ fontWeight: 'bold', color: '#dc3545' }}>
                  📞 {selectedErrand.contact}
                </div>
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
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Admin