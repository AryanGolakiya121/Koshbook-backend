import { HTTP_STATUS } from "../constants/http-status.js";


const ApiResponse = (res, statusCode = HTTP_STATUS.OK, message, data = null) => {
    return res.status(statusCode).json({
        success: true, message, data
    })
}

export default ApiResponse;

