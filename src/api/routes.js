const express = require("express");
const router = express.Router();
const controller = require("./controller");

router.post("/submit", controller.submitJob);
router.get("/status/:id", controller.getStatus);
router.get("/result/:id", controller.getResult);

module.exports = router;