import { Router, type IRouter } from "express"
import healthRouter from "./health"
import documentsRouter from "./documents"
import mockTestsRouter from "./mock-tests"
import adminRouter from "./admin"
import searchRouter from "./search"
import visitsRouter from "./visits"
import paymentsRouter from "./payments"
import historyRouter from "./history"
import categoriesRouter from "./categories"
import prerenderRouter from "./prerender"

const router: IRouter = Router()

router.use(healthRouter)
router.use(documentsRouter)
router.use(mockTestsRouter)
router.use(adminRouter)
router.use(searchRouter)
router.use(visitsRouter)
router.use(paymentsRouter)
router.use(historyRouter)
router.use(categoriesRouter)
router.use(prerenderRouter)
router.use(require('./reference-notes'))

export default router