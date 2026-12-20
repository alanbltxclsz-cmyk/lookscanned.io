import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'index',
      redirect: { name: 'scan' }
    },
    {
      path: '/scan',
      name: 'scan',
      component: () => import('@/views/ScanViewFeatureDetectView.vue')
    },
    {
      path: '/scan-canvas',
      name: 'scan-canvas',
      component: () => import('@/views/CanvasScanView.vue')
    },
    {
      path: '/scan-magica',
      name: 'scan-magica',
      component: () => import('@/views/MagicaScanView.vue')
    },
    // catch all redirect to scan
    {
      path: '/:pathMatch(.*)*',
      name: 'catch-all',
      redirect: { name: 'scan' }
    }
  ]
})

export default router
