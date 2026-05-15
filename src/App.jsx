import { useEffect, useMemo, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'todo-reminder.tasks'
const FILTERS = ['全部', '待办', '已完成', '已过期']
const PRIORITIES = ['普通', '重要', '紧急']

const nowForInput = () => {
  const date = new Date(Date.now() + 30 * 60 * 1000)
  date.setSeconds(0, 0)
  return date.toISOString().slice(0, 16)
}

const seedTasks = [
  {
    id: crypto.randomUUID(),
    title: '整理今天的重点事项',
    note: '把最需要提醒的任务放到最上面。',
    dueAt: nowForInput(),
    priority: '重要',
    completed: false,
    notified: false,
    createdAt: new Date().toISOString(),
  },
]

function App() {
  const [tasks, setTasks] = useState(() => {
    const cached = localStorage.getItem(STORAGE_KEY)
    return cached ? JSON.parse(cached) : seedTasks
  })
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [dueAt, setDueAt] = useState(nowForInput)
  const [priority, setPriority] = useState('普通')
  const [filter, setFilter] = useState('待办')
  const [query, setQuery] = useState('')
  const [noticeStatus, setNoticeStatus] = useState(
    'Notification' in window ? Notification.permission : 'unsupported',
  )

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
  }, [tasks])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now()
      setTasks((currentTasks) =>
        currentTasks.map((task) => {
          const shouldNotify =
            !task.completed &&
            !task.notified &&
            task.dueAt &&
            new Date(task.dueAt).getTime() <= now

          if (!shouldNotify) {
            return task
          }

          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('待办提醒', {
              body: task.title,
              tag: task.id,
            })
          }

          return { ...task, notified: true }
        }),
      )
    }, 15000)

    return () => window.clearInterval(timer)
  }, [])

  const stats = useMemo(() => {
    const pending = tasks.filter((task) => !task.completed).length
    const overdue = tasks.filter((task) => isOverdue(task)).length
    const done = tasks.length - pending
    return { pending, overdue, done }
  }, [tasks])

  const visibleTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return [...tasks]
      .filter((task) => {
        if (filter === '待办') return !task.completed
        if (filter === '已完成') return task.completed
        if (filter === '已过期') return isOverdue(task)
        return true
      })
      .filter((task) => {
        if (!normalizedQuery) return true
        return `${task.title} ${task.note}`.toLowerCase().includes(normalizedQuery)
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed)
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
      })
  }, [filter, query, tasks])

  const addTask = (event) => {
    event.preventDefault()
    const trimmedTitle = title.trim()

    if (!trimmedTitle) {
      return
    }

    setTasks((currentTasks) => [
      {
        id: crypto.randomUUID(),
        title: trimmedTitle,
        note: note.trim(),
        dueAt,
        priority,
        completed: false,
        notified: false,
        createdAt: new Date().toISOString(),
      },
      ...currentTasks,
    ])

    setTitle('')
    setNote('')
    setPriority('普通')
    setDueAt(nowForInput())
  }

  const requestPermission = async () => {
    if (!('Notification' in window)) {
      setNoticeStatus('unsupported')
      return
    }

    const permission = await Notification.requestPermission()
    setNoticeStatus(permission)
  }

  const toggleTask = (taskId) => {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task,
      ),
    )
  }

  const deleteTask = (taskId) => {
    setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId))
  }

  const postponeTask = (taskId) => {
    const nextDueAt = new Date(Date.now() + 15 * 60 * 1000)
    nextDueAt.setSeconds(0, 0)

    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId
          ? { ...task, dueAt: nextDueAt.toISOString().slice(0, 16), notified: false }
          : task,
      ),
    )
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Todo Reminder</p>
            <h1>待办事项提醒工具</h1>
          </div>
          <button className="notice-button" type="button" onClick={requestPermission}>
            {noticeLabel(noticeStatus)}
          </button>
        </header>

        <section className="summary-grid" aria-label="任务统计">
          <div>
            <span>{stats.pending}</span>
            <p>待处理</p>
          </div>
          <div>
            <span>{stats.overdue}</span>
            <p>已过期</p>
          </div>
          <div>
            <span>{stats.done}</span>
            <p>已完成</p>
          </div>
        </section>

        <form className="task-form" onSubmit={addTask}>
          <div className="field title-field">
            <label htmlFor="task-title">任务</label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="例如：16:00 回电话"
            />
          </div>
          <div className="field">
            <label htmlFor="task-due">提醒时间</label>
            <input
              id="task-due"
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="task-priority">优先级</label>
            <select
              id="task-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              {PRIORITIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="field note-field">
            <label htmlFor="task-note">备注</label>
            <textarea
              id="task-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="补充地点、材料或上下文"
              rows="3"
            />
          </div>
          <button className="primary-button" type="submit">
            添加待办
          </button>
        </form>

        <section className="list-tools">
          <div className="tabs" role="tablist" aria-label="筛选任务">
            {FILTERS.map((item) => (
              <button
                className={filter === item ? 'active' : ''}
                key={item}
                type="button"
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="search-box">
            <span>搜索</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="任务或备注"
            />
          </label>
        </section>

        <section className="task-list" aria-label="待办列表">
          {visibleTasks.length === 0 ? (
            <div className="empty-state">当前没有匹配的待办事项</div>
          ) : (
            visibleTasks.map((task) => (
              <article
                className={`task-card ${task.completed ? 'completed' : ''} ${
                  isOverdue(task) ? 'overdue' : ''
                }`}
                key={task.id}
              >
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                  />
                  <span>
                    <strong>{task.title}</strong>
                    <small>{formatDue(task.dueAt)}</small>
                  </span>
                </label>
                {task.note ? <p className="task-note">{task.note}</p> : null}
                <footer className="task-actions">
                  <span className={`priority ${priorityClass(task.priority)}`}>
                    {task.priority}
                  </span>
                  <button type="button" onClick={() => postponeTask(task.id)}>
                    推迟 15 分钟
                  </button>
                  <button type="button" onClick={() => deleteTask(task.id)}>
                    删除
                  </button>
                </footer>
              </article>
            ))
          )}
        </section>
      </section>
    </main>
  )
}

const isOverdue = (task) =>
  !task.completed && task.dueAt && new Date(task.dueAt).getTime() < Date.now()

const formatDue = (dueAt) => {
  if (!dueAt) return '未设置提醒'

  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dueAt))
}

const priorityClass = (priority) => {
  if (priority === '紧急') return 'urgent'
  if (priority === '重要') return 'high'
  return 'normal'
}

const noticeLabel = (status) => {
  if (status === 'granted') return '通知已开启'
  if (status === 'denied') return '通知被阻止'
  if (status === 'unsupported') return '不支持通知'
  return '开启通知'
}

export default App
