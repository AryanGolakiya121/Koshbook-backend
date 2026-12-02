import argon2 from "argon2";
import { z } from "zod";
import Transaction from "../models/transaction.model.js";
import Admin from "../models/admin.model.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import mongoose from "mongoose";
import { comparePassword } from "../utils/helper.js";
import Bank from "../models/bank.model.js";
import { TransactionType } from "../utils/enum.js";

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

export const addTransaction = async(req, res, next) => {
  try {
    const { date, amount, type, party, firm, bankId, description } = req.body;

    if(!mongoose.Types.ObjectId.isValid(bankId)) {
      throw new ApiError(400, "Bank id is not valid");
    }

    const bank = await Bank.findOne({_id: bankId, isActive: true, isDeleted: false}).select("-__v").lean();

    if (!bank) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, "Bank not found")
    }

    const createTransaction = {
      date,
      amount,
      type,
      party,
      bankId: bank._id,
      description: description && description !== "" ? description : "",
    }

    const tranaction = await Transaction.create(createTransaction)

    // populate bank details
    await tranaction.populate("bankId", "name isActive");

    return ApiResponse(res, HTTP_STATUS.CREATED, "Transaction added successfully", tranaction)

    // return ApiResponse(res, HTTP_STATUS.CREATED, "Transaction added successfully", 
    //   {
    //     ...transaction.toObject(),
    //     amount: transaction.amount.toString(),
    //   }
    // )

  } catch (error) {
    console.log("Error while adding tranaction: ",error);
    next(error);
  }
}

export const updateTransaction = async(req, res, next) => {
  try {
    const { transactionId, date, amount, type, party, firm, bankId, description} = req.body;

    
    // if(!mongoose.Types.ObjectId.isValid(transactionId)) {
    //   throw new ApiError(400, "Transaction id is not valid");
    // }

    // if(!mongoose.Types.ObjectId.isValid(bankId)) {
    //   throw new ApiError(400, "Bank id is not valid");
    // }

    // const checkBank = await Bank.findOne({_id: bankId, isActive: true, isDeleted: false}).select("-__v").lean();

    // if (!checkBank) {
    //   throw new ApiError(HTTP_STATUS.NOT_FOUND, "Bank not found")
    // } 

    // const tranaction = await Transaction.findOne({ _id: transactionId, isLocked: false, isDeleted: false});
  
    // if (tranaction.isLocked) {
    //   throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Please unlock the transaction to update it")
    // }

      // Build the update data
    const updateData = {};
      
    // if(!tranaction) {
    //   throw new ApiError(HTTP_STATUS.NOT_FOUND, "Transaction not found or locked")
    // }

    if(date !== undefined) {
      updateData.date = date
    }
  
    if (amount !== undefined) {
      updateData.amount = amount
    }

    if (type !== undefined) {
      updateData.type = type;
    }

    if (party !== undefined) {
      updateData.party = party;
    }

    if (description !== undefined) {
      updateData.description = description;
    }
    // if (firm !== undefined) {
    //   updateData.firm = firm;
    // }

    // Validate bank only when changing it
    if (bankId !== undefined) {
      const bank = await Bank.findOne({_id: bankId, isActive: true});

      if (!bank) {
        throw new ApiError(HTTP_STATUS.NOT_FOUND, "Bank not found or inactive");
      }

      updateData.bankId = bank._id;
    }

    if (Object.keys(updateData).length === 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "No fields provided for update")
    }

    // await tranaction.save();

    const tranaction = await Transaction.findOneAndUpdate(
      {
        _id: transactionId,
        isLocked: false,
        isDeleted: false
      },
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true
      }
    ).populate("bankId", "name isActive")

    if(!tranaction) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, "Transaction not found or locked")
    }

    return ApiResponse(res, HTTP_STATUS.OK, "Transaction updated successfully",)

  } catch (error) {
    console.log("Error while edit tranaction: ",error);
    next(error);
  }
}

export const getAllTransaction = async(req, res, next) => {
  try {

    const { 
      page, 
      limit, 
      sortBy, 
      sortOrder, 
      search,
      party,
      bank,
      firm,
      isMatched, 
      isLocked, 
      isDeleted,
      minAmount,
      maxAmount,
      fromDate,
      toDate,
      type
    } = req.body;

    const timezone = "Asia/Kolkata";
    const dayStart = (date) => new Date(`${date}T00:00:00.000+05:30`);
    const nextDay = (date) => new Date(dayStart(date).getTime() + 86400000)

    if (fromDate && toDate && fromDate > toDate) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid date range")
    }

    const filter = { isDeleted: false };
    const currentPage = Number(page) || 1;
    const pageSize = Number(limit) || 10;

    const skip = (currentPage - 1) * pageSize;

    if (search?.trim()) {
      const searchValue = escapeRegex(search.trim());

      const regex = new RegExp(searchValue, "i");

      filter.$or = [
        { party: regex },
        { "bank.name": regex },
      ];
    }

    if (party) filter.party = { $regex: party, $options: "i" }

    if (bank) {
      if (!mongoose.Types.ObjectId.isValid(bank)) {
        throw new ApiError(400, "Bank id is not a valid id");
      }
      filter.bankId = new mongoose.Types.ObjectId(bank);
    }

    // if (bank) {
    //   filter["bank.name"] = { $regex: `^${bank}$`, $options: "i" }
    // }

    if (isMatched !== undefined) filter.isMatched = isMatched;
    if (isLocked !== undefined) filter.isLocked = isLocked;
    if (isDeleted !== undefined) filter.isDeleted = isDeleted;

    if (minAmount !== undefined || maxAmount !== undefined) {
      filter.amount = {};
 
      if (minAmount !== undefined) {
        filter.amount.$gte = mongoose.Types.Decimal128.fromString(minAmount);
      }
      if (maxAmount !== undefined) {
        filter.amount.$lte = mongoose.Types.Decimal128.fromString(maxAmount); 
      }
    }

    const hasDateRange = Boolean(fromDate || toDate);
    if (hasDateRange) {
      filter.date = {
        ...(fromDate && { $gte: dayStart(fromDate) }),
        ...(toDate && { $lt: nextDay(toDate) }),
      }
    }
    
    // type filtering
    if (type !== undefined) {
      if (!Object.values(TransactionType).includes(type)) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid transaction type");
      }

      filter.type = type;
    }
    // sorting
    const sortField = sortBy || "createdAt";
    const sortDirection = (sortOrder || "desc").toLowerCase() === "asc" ? 1 : -1;

    const zero = mongoose.Types.Decimal128.fromString("0");

    const [result] = await Transaction.aggregate([
      {
        $lookup: {
          from: "banks",
          localField: "bankId",
          foreignField: "_id",
          as: "bank",
        }
      },
      {
        $unwind: {
          path: "$bank",
          preserveNullAndEmptyArrays: true,
        }
      },
      {
        $match: filter,
      },
      {
        $facet: {
          // 1. Paginated transactions
          tranactions: [
            {
              $sort: {
                [sortField]: sortDirection,
                _id: -1,
              },
            },
            {
              $skip: skip
            },
            {
              $limit: pageSize
            },
            {
              $project: {
                __v: 0,
                "bank.nameKey": 0,
                "bank.__v": 0,
                "bank.isDeleted": 0,
                "bank.createdAt": 0,
                "bank.updatedAt": 0
              }
            }
          ],
          // 2. Total matching documents
          totalCount: [
            { $count: "count" }
          ],
          // 3. Financial totals
          totals: [
            {
              $group: {
                _id: null,
                received: {
                  $sum: {
                    $cond: [
                      { $eq: ["$type", TransactionType.CREDIT] },
                      "$amount", zero
                    ],
                  },
                },
                paid: {
                  $sum: {
                    $cond: [
                      { $eq: ["$type", TransactionType.DEBIT] },
                      "$amount", zero,
                    ],
                  },
                },
              }
            },
            {
              $project: {
                _id: 0,
                received: 1,
                paid: 1,
                net: { $subtract: ["$received", "$paid"] }
              }
            }
          ]
        }
      }
    ]);

    const totalCount = result.totalCount[0]?.count ?? 0;
    const summary = result.totals[0];

    const data = {
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
      currentPage,
      limit: pageSize,

      totals: {
        received: summary?.received?.toString() ?? "0",
        paid: summary?.paid?.toString() ?? "0",
        net: summary?.net?.toString() ?? "0",
      },

      transactions: result.tranactions
    };

    return ApiResponse(res, HTTP_STATUS.OK, "Transaction fetched successfully", data);
  } catch (error) {
    console.log("Error while fetch tranaction: ",error);
    next(error);
  }
}

export const getTransactionDetailById = async(req, res, next) => {
  try {
    const { transactionId } = req.params;

    if(!mongoose.Types.ObjectId.isValid(transactionId)) {
      throw new ApiError(400, "Transaction id is not valid");
    }

    const tranaction = await Transaction.findOne({ _id: transactionId, isDeleted: false, }).select("-__v").populate("bankId", "name _id").lean();

    if (!tranaction) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, "Transaction not found")
    }

    return ApiResponse(res, HTTP_STATUS.OK, "Transaction fetched successfully", tranaction);
  } catch (error) {
    console.log("Error while fetch transaction by id: ",error);
    next(error);
  }
}

export const deleteTransaction = async(req, res, next) => {
  try {
    const { transactionId } = req.params;

    if(!mongoose.Types.ObjectId.isValid(transactionId)) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Transaction id is not valid");
    }

    // const tranaction = await Transaction.findOne({ _id: transactionId, isLocked: false, isDeleted: false })
    const tranaction = await Transaction.findByIdAndUpdate(
      {
        _id: transactionId,
        isLocked: false,
        isDeleted: false
      },
      {
        $set: { isDeleted: true }
      },
      {
        new: true,
      }
      
    )
    if (!tranaction) {
      throw new ApiError(HTTP_STATUS.CONFLICT, "Transaction not found or locked")
    }

    return ApiResponse(res, HTTP_STATUS.OK, "Transaction deleted successfully", null)
  } catch (error) {
    console.log("Error while deleting transaction: ",error);
    next(error);
  }
}

export const lockTransaction = async(req, res, next) => {
  try {
    const { transactionId, transactionIds } = req.body;

    if (!transactionIds || !Array.isArray(transactionIds) || transactionIds.length === 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Transaction ids are required to lock the transactions");
    }

    // Validate ObjectIds
    const inValidIds = transactionIds.filter((id) => typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id));

    if (inValidIds.length > 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "One or more transaction IDs are invalid");
    }

    // Remove duplicate IDs
    const uniqueIds = [...new Set(transactionIds)]

    const transactions = await Transaction.updateMany(
      {
        _id: { $in: uniqueIds },
        isLocked: false,
        isDeleted: false
      },
      {
        $set: { isLocked: true } ,
      },
      // {
      //   new: true,
      //   runValidators: true
      // }
    )


    const data = {
      requestedCount: uniqueIds.length,
      matchedCount: transactions.matchedCount,
      modifiedCount: transactions.modifiedCount,
      skippedCount: uniqueIds.length - transactions.matchedCount
    }

    if (!transactions.matchedCount === 0) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, "Transaction not found, deleted or already locked");
    }

    return ApiResponse(res, HTTP_STATUS.OK, "Transactions locked successfully",)
  } catch (error) {
    console.log("Error while locking the transaction:",error)
    next(error);
  }
}

export const unlockTransaction = async(req, res, next) => {
  try {
  
    const { password, transactionId, transactionIds } = req.body;

    const adminId = req.admin._id;

    if (!transactionIds || !Array.isArray(transactionIds) || transactionIds.length === 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Transaction ids are required to unlock the transactions");
    }

    // Validate ObjectIds
    const inValidIds = transactionIds.filter((id) => typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id));

    if (inValidIds.length > 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "One or more transaction IDs are invalid");
    }

    // Remove duplicate IDs
    const uniqueIds = [...new Set(transactionIds)]

    if (!password) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Password is required to unlock the transaction");
    }

    const admin = await Admin.findById(adminId).select("password email");

    if (!admin) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, "Admin not exists");
    }

    const isPasswordValid = await comparePassword(password, admin.password);

    if (!isPasswordValid) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid admin password")
    }

    // Unlock only an active, locked transaction
    const tranactions = await Transaction.updateMany(
      {
        _id: { $in: uniqueIds },
        isLocked: true,
        isDeleted: false
      },
      { 
        $set: { isLocked: false }
      },
      // {
      //   new: true,
      //   runValidators: true
      // }
    );

    if (tranactions.matchedCount === 0) {
      throw new ApiError(HTTP_STATUS.CONFLICT, "No eligible transactions found to unlock");
    }

    const data = {
      totalRequested: uniqueIds.length,
      totalUnlocked: tranactions.modifiedCount,
      totalMatched: tranactions.matchedCount,
      totalSkipped: uniqueIds.length - tranactions.modifiedCount
    }

    return ApiResponse(res, HTTP_STATUS.OK, "Transactions unlocked successfully",)
  } catch (error) {
    console.log("Error while unlocking the transaction:",error);
    next(error);
  }
}

export const updateTransactionMatch = async(req, res, next) => {
  try {
    const { transactionIds, isMatched } = req.body;

    // Validate transaction IDs
    if (!Array.isArray(transactionIds) || transactionIds.length === 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "At least one transaction ID is required");
    }
    

    if (typeof isMatched !== "boolean") {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "isMatched must be in boolean (true/false)");
    }

    // Validate ObjectIds
    const inValidIds = transactionIds.filter((id) => typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id));

    if (inValidIds.length > 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "One or more transaction IDs are invalid");
    }

    // Remove duplicate IDs
    const uniqueIds = [...new Set(transactionIds)]

    const transaction = await Transaction.updateMany(
      {
        _id: { $in: uniqueIds },
        isLocked: false,
        isDeleted: false
      },
      { 
        $set: { isMatched }
      },
    );

    if (transaction.matchedCount === 0) {
      throw new ApiError(HTTP_STATUS.CONFLICT, "Transaction not found, deleted or locked");
    }

    const data = {
      requestedCount: uniqueIds.length,
      matchedCount: transaction.matchedCount,
      modifiedCount: transaction.modifiedCount,
      skippedCount: uniqueIds.length - transaction.matchedCount
    }

    return ApiResponse(res, HTTP_STATUS.OK, "Transaction matching status updated successfully",)
  } catch (error) {
    console.log("Error while updating transaction match: ",error);
    next(error);
  }
}