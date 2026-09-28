import prisma  from "../db/prisma.js";
import jwt from "jsonwebtoken";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError }from "../utils/ApiError.js";

const authUser=asyncHandler(async (req,res,next)=>{

    const token=req.cookies.accessToken;
    if(!token){
        throw new ApiError("Unauthorized",401);
    }
    let decodedToken;
    try {
        decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch {
        throw new ApiError(401, "Invalid or expired access token");
    }
    const user = await prisma.user.findUnique({
    where: {
        id: decodedToken.id
    },
    select: {
        id: true,
        email: true,
        name: true,
        profilePic: true,
        createdAt: true,
        updatedAt: true
    }
    });
    if(!user){
        throw new ApiError(401, "Invalid token");
    }
    req.user=user;
    next();
})
export {authUser};
