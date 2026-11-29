import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import itemsRouter from "./items";
import listingsRouter from "./listings";
import ordersRouter from "./orders";
import shippingRouter from "./shipping";
import analyticsRouter from "./analytics";
import aiRouter from "./ai";
import agentRouter from "./agent";
import workflowRouter from "./workflow";
import buyScannerRouter from "./buy-scanner";
import autopilotRouter from "./autopilot";
import offersRouter from "./offers";
import fulfillmentRouter from "./fulfillment";
import { requireAuth } from "../lib/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(requireAuth);
router.use(itemsRouter);
router.use(listingsRouter);
router.use(ordersRouter);
router.use(shippingRouter);
router.use(analyticsRouter);
router.use(aiRouter);
router.use(agentRouter);
router.use(workflowRouter);
router.use(buyScannerRouter);
router.use(autopilotRouter);
router.use(offersRouter);
router.use(fulfillmentRouter);

export default router;
