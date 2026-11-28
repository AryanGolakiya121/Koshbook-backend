import Admin from "../models/admin.model.js";
import Bank from "../models/bank.model.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import mongoose from "mongoose";
import { comparePassword } from "../utils/helper.js";
import { TransactionType } from "../utils/enum.js";

const normalizedBankName = (name) => name.trim().replace(/\s+/g, " ").toLowerCase();

export const addBank = async(req, res, next) => {
    try {
        const name = req.body.name.trim().replace(/\s+/g, " ");
        const nameKey = normalizedBankName(name);
        const description = req.body.description;
        const existingBank = await Bank.findOne({ nameKey });

        if (existingBank) {
            throw new ApiError(HTTP_STATUS.CONFLICT, "Bank already exists with same name");
        }

        const createBank = {
            name,
            nameKey,
            description: description && description !== undefined ? description : ""
        }
        const bank = await Bank.create(createBank);
        return ApiResponse(res, HTTP_STATUS.CREATED, "Bank added successfully", bank);
    } catch (error) {
        console.log("Error while adding the bank: ",error)
        next(error);
    }
}

export const updateBank = async(req, res, next) => {
    try {
        const { bankId } = req.body;
        const name = req.body.name.trim().replace(/\s+/g, " ");
        const description = req.body.description;

        

        if(!mongoose.Types.ObjectId.isValid(bankId)) {
            throw new ApiError(400, "Bank id is not valid");
        }

        const bank = await Bank.findOneAndUpdate(
            { _id: bankId, isActive: true },
            {
                $set: {
                    name,
                    nameKey: normalizedBankName(name),
                    description: description
                },
            },
            { new: true, runValidators: true }
        );

        if (!bank) {
            throw new ApiError(404, "Active bank not found");
        }

        return ApiResponse(
            res,
            HTTP_STATUS.OK,
            "Bank updated successfully",
            bank
        );
    } catch (error) {
        console.log("Error while updating the bank: ",error)
        next(error);
    }
}

export const changeBankStatus = async(req, res, next) => {
    try {
        const { bankId, isActive } = req.body;

        if(!mongoose.Types.ObjectId.isValid(bankId)) {
            throw new ApiError(400, "Bank id is not valid");
        }

        if (isActive === undefined) {
            throw new ApiError(HTTP_STATUS.BAD_REQUEST, "isActive must be in boolean (true/false)");
        }
        const bank = await Bank.findByIdAndUpdate(
            bankId,
            {
                $set: { isActive }
            },
            // {
            //     new: true,
            //     runValidators: true
            // }
        );

        if (!bank) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, "Bank not found")
        }
        
        return ApiResponse(res, HTTP_STATUS.OK, "Bank status updated successfully");
    } catch (error) {
        console.log("Error while adding the bank: ",error)
        next(error);
    }
}

export const getAllBankList = async(req, res, next) => {
    try {
        const bank = await Bank.find({ isActive: true, isDeleted: false }).select("_id name isActive").lean()

        return ApiResponse(res, HTTP_STATUS.OK, "Banks fetched successfully", bank)
    } catch (error) {
        console.log("Error while adding the bank: ",error)
        next(error);
    }
}

export const getBankSummary = async(req, res, next) => {
    try {

        const { bank, page = 1, limit = 10 } = req.query;
        
        const currentPage = Number(page);
        const pageSize = Number(limit);

        const skip = (currentPage - 1) * pageSize;
        
        const zero = mongoose.Types.Decimal128.fromString("0");

        const [result] = await Bank.aggregate([
            {
                $match: { 
                    isDeleted: false,
                    ...(bank && {
                        name: {
                            $regex: bank.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                            $options: "i",
                        }
                    })
                }
            },
            {
                $lookup: {
                    from: "transactions",
                    let: { bankId: "$_id"},
                    pipeline: [
                        {
                            $match: {
                                isDeleted: false,
                                $expr: { $eq: ["$bankId", "$$bankId"]}
                            }
                        },
                        {
                            $group: {
                                _id: null,
                                totalCredit: {
                                    $sum: {
                                        $cond: [
                                            {
                                                $eq: ["$type", TransactionType.CREDIT],
                                            },
                                            "$amount",
                                            zero
                                        ]
                                    }
                                },
                                totalDebit: {
                                   $sum: {
                                        $cond: [
                                            {
                                                $eq: ["$type", TransactionType.DEBIT]
                                            },
                                            "$amount",
                                            zero
                                        ]
                                    }
                                },
                                totalTransactions: {
                                    $sum: 1,
                                },

                                creditTransactions: {
                                    $sum: {
                                        $cond: [
                                            {
                                                $eq: [ "$type", TransactionType.CREDIT],
                                            },
                                            1,
                                            0,
                                        ],
                                    },
                                },
                                debitTransactions: {
                                    $sum: {
                                        $cond: [
                                            {
                                                $eq: ["$type",TransactionType.DEBIT],
                                            },
                                            1,
                                            0,
                                        ],
                                    },
                                },
                                matchedTransactions: {
                                    $sum: {
                                        $cond: [
                                            { $eq: ["$isMatched", true] },
                                            1,
                                            0,
                                        ],
                                    },
                                },

                                lastTransactionDate: {
                                    $max: "$date",
                                },
                            }
                        }
                    ],
                    as: "stats"
                }
            },
            {
                $unwind: {
                    path: "$stats",
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $addFields: {
                    totalCredit: {$ifNull: ["$stats.totalCredit", zero]},
                    totalDebit: {$ifNull: ["$stats.totalDebit", zero]},
                    totalTransactions: {$ifNull: ["$stats.totalTransactions", 0]},
                    creditTransactions: {$ifNull: ["$stats.creditTransactions", 0]},
                    debitTransactions: {$ifNull: ["$stats.debitTransactions", 0]},
                    matchedTransactions: {$ifNull: ["$stats.matchedTransactions", 0],},
                    lastTransactionDate: {$ifNull: ["$stats.lastTransactionDate", null],},
                },
            },
            {
                $addFields: {
                    netMovement: {
                        $subtract: ["$totalCredit", "$totalDebit"],
                    },
                    unmatchedTransactions: {
                        $subtract: [ "$totalTransactions","$matchedTransactions"],
                    },
                }
            },
            {
                $facet: {
                    banks: [
                        { $sort: {name: 1, _id: 1 } },
                        {
                            $skip: skip
                        },
                        {
                            $limit: pageSize
                        },
                        {
                            $project: {
                                _id: 1,
                                name: 1,
                                isActive: 1,
                                description: 1,
                                totalCredit: 1,
                                totalDebit: 1,
                                netMovement: 1,
                                totalTransactions: 1,
                                creditTransactions: 1,
                                debitTransactions: 1,
                                matchedTransactions: 1,
                                unmatchedTransactions: 1,
                                lastTransactionDate: 1,
                            },
                        }
                    ],
                    totalCount: [
                        {
                            $count: "count"
                        }
                    ],
                    overview: [
                        {
                            $group: {
                                _id: null,

                                totalBanks: { $sum: 1 },

                                activeBanks: {
                                    $sum: {
                                        $cond: [
                                            { $eq: ["$isActive", true] },
                                            1,
                                            0,
                                        ],
                                    },
                                },

                                totalCredit: {
                                    $sum: "$totalCredit",
                                },

                                totalDebit: {
                                    $sum: "$totalDebit",
                                },

                                netMovement: {
                                    $sum: "$netMovement",
                                },

                                totalTransactions: {
                                    $sum: "$totalTransactions",
                                },

                                matchedTransactions: {
                                    $sum: "$matchedTransactions",
                                },

                                unmatchedTransactions: {
                                    $sum: "$unmatchedTransactions",
                                },
                            },
                        },
                    ]
                }
            }
        ]);

        const formatAmount = (value) => value?.toString() ?? "0";

        const banks = result.banks.map((bank) => ({
            ...bank,
            totalCredit: formatAmount(bank.totalCredit),
            totalDebit: formatAmount(bank.totalDebit),
            netMovement: formatAmount(bank.netMovement),
        }))

        const overview = result.overview[0];
        const totalCount = result.totalCount[0]?.count ?? 0;

        const data = {
            totalCount,
            totalPages: Math.ceil(totalCount / pageSize),
            currentPage,
            limit: pageSize,
            
            overview: {
                totalBanks: overview?.totalBanks ?? 0,
                activeBanks: overview?.activeBanks ?? 0,
                totalCredit: formatAmount(overview?.totalCredit),
                totalDebit: formatAmount(overview?.totalDebit),
                netMovement: formatAmount(overview?.netMovement),
                totalTransactions: overview?.totalTransactions ?? 0,
                matchedTransactions: overview?.matchedTransactions ?? 0,
                unmatchedTransactions: overview?.unmatchedTransactions ?? 0,
            },
            banks
        }

        return ApiResponse(res, HTTP_STATUS.OK, "Bank sumary fetched successfully", data)
    } catch (error) {
        console.log("Error while fetching bank summary: ",error);
        next(error);
    }
}