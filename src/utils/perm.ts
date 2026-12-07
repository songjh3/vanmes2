import { useAuthStore } from '@/stores/auth'

/**
 * 按钮级权限判断：当前登录用户的角色菜单树中是否含该权限码（type=F 节点）
 * 超级管理员直接放行；权限随登录加载，页面刷新/重登后生效
 */
export function hasPerm(code: string): boolean {
  const auth = useAuthStore()
  if (auth.isAdmin) return true
  return (auth.user?.menus || []).some(m => m.type === 'F' && m.permission === code)
}
