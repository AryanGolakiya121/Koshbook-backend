import mongoose from "mongoose";
import Bank from "../models/bank.model.js";
import Transaction from "../models/transaction.model.js";
import ApiResponse from "../utils/ApiResponse.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { TransactionType } from "../utils/enum.js";

export const getDashboardSummary = async (req, res, next) => {
    try {
        const { fromDate, toDate, bankId } = req.query;
        const timezone = "Asia/Kolkata";
        const dayStart = (date) => new Date(`${date}T00:00:00.000+05:30`);
        const nextDay = (date) => new Date(dayStart(date).getTime() + 86400000);
        const monthOf = (date) => {
            const parts = new Intl.DateTimeFormat("en", {
                timeZone: timezone, year: "numeric", month: "2-digit",
            }).formatToParts(date);
            return `${parts.find((part) => part.type === "year").value.padStart(4, "0")}-${parts.find((part) => part.type === "month").value}`;
        };
        // Integer month arithmetic avoids host timezone and years 00–99 Date quirks.
        const monthNumber = (month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
        const monthLabel = (number) => `${String(Math.floor(number / 12)).padStart(4, "0")}-${String(number % 12 + 1).padStart(2, "0")}`;
        const currentMonth = monthOf(new Date());
        const defaultStart = monthLabel(monthNumber(currentMonth) - 5);
        const defaultEnd = monthLabel(monthNumber(currentMonth) + 1);
        const hasDateRange = Boolean(fromDate || toDate);
        const filter = { isDeleted: false };
        if (bankId) filter.bankId = new mongoose.Types.ObjectId(bankId);
        if (hasDateRange) {
            filter.date = {
                ...(fromDate && { $gte: dayStart(fromDate) }),
                ...(toDate && { $lt: nextDay(toDate) }),
            };
        }

        const zero = mongoose.Types.Decimal128.fromString("0");
        const financialGroup = {
            totalCredit: { $sum: { $cond: [{ $eq: ["$type", TransactionType.CREDIT] }, "$amount", zero] } },
            totalDebit: { $sum: { $cond: [{ $eq: ["$type", TransactionType.DEBIT] }, "$amount", zero] } },
            totalTransactions: { $sum: 1 },
        };
        const matchedGroup = { $sum: { $cond: [{ $eq: ["$isMatched", true] }, 1, 0] } };
        const financialProjection = {
            _id: 0,
            totalCredit: { $toString: "$totalCredit" },
            totalDebit: { $toString: "$totalDebit" },
            netMovement: { $toString: { $subtract: ["$totalCredit", "$totalDebit"] } },
            totalTransactions: 1,
        };
        const unmatchedProjection = { $subtract: ["$totalTransactions", "$matchedTransactions"] };

        // Two bounded result sets: bank metadata (also supplies global counts),
        // and one transaction scan shared by the summary facets.
        const [banks, [result]] = await Promise.all([
            Bank.find({ isDeleted: false }).select("_id name isActive").sort({ name: 1, _id: 1 }).lean(),
            Transaction.aggregate([
                { $match: filter },
                {
                    $lookup: {
                        from: Bank.collection.name,
                        localField: "bankId",
                        foreignField: "_id",
                        pipeline: [
                            { $match: { isDeleted: false } },
                            { $project: { _id: 1, name: 1, isActive: 1 } },
                        ],
                        as: "bank",
                    },
                },
                // Exclude deleted or missing banks, but retain inactive banks.
                { $unwind: "$bank" },
                {
                    $facet: {
                        overview: [
                            {
                                $group: {
                                    _id: null,
                                    ...financialGroup,
                                    matchedTransactions: matchedGroup,
                                    lockedTransactions: { $sum: { $cond: [{ $eq: ["$isLocked", true] }, 1, 0] } },
                                },
                            },
                            {
                                $project: {
                                    ...financialProjection,
                                    matchedTransactions: 1,
                                    unmatchedTransactions: unmatchedProjection,
                                    lockedTransactions: 1,
                                    unlockedTransactions: { $subtract: ["$totalTransactions", "$lockedTransactions"] },
                                },
                            },
                        ],
                        bankSummary: [
                            { $group: { _id: "$bankId", ...financialGroup, matchedTransactions: matchedGroup } },
                            {
                                $project: {
                                    ...financialProjection,
                                    bankId: "$_id",
                                    matchedTransactions: 1,
                                    unmatchedTransactions: unmatchedProjection,
                                },
                            },
                        ],
                        cashFlow: [
                            ...(!hasDateRange ? [{ $match: { date: { $gte: dayStart(`${defaultStart}-01`), $lt: dayStart(`${defaultEnd}-01`) } } }] : []),
                            {
                                $group: {
                                    _id: { $dateToString: { format: "%Y-%m", date: "$date", timezone } },
                                    ...financialGroup,
                                },
                            },
                            { $sort: { _id: 1 } },
                            { $project: { ...financialProjection, month: "$_id" } },
                        ],
                        recentTransactions: [
                            { $sort: { date: -1, _id: -1 } },
                            { $limit: 5 },
                            {
                                $project: {
                                    _id: 1, date: 1, amount: { $toString: "$amount" }, type: 1,
                                    party: 1, firm: 1, bankId: 1, bank: 1, isMatched: 1,
                                    isLocked: 1, isDeleted: 1, description: 1, createdAt: 1, updatedAt: 1,
                                },
                            },
                        ],
                    },
                },
            ]),
        ]);

        const emptyFinancials = { totalCredit: "0", totalDebit: "0", netMovement: "0", totalTransactions: 0 };
        const totals = result?.overview[0] ?? emptyFinancials;
        const bankStats = new Map((result?.bankSummary ?? []).map((bank) => [bank.bankId.toString(), bank]));
        const cashRows = result?.cashFlow ?? [];
        // A one-sided range is unbounded for activity. Fill its open end through
        // the first/last matching month, or the supplied month if there is no data.
        const firstMonth = hasDateRange ? (fromDate?.slice(0, 7) ?? cashRows[0]?.month ?? toDate.slice(0, 7)) : defaultStart;
        const lastMonth = hasDateRange ? (toDate?.slice(0, 7) ?? cashRows.at(-1)?.month ?? fromDate.slice(0, 7)) : currentMonth;
        const cashByMonth = new Map(cashRows.map((row) => [row.month, row]));
        const cashFlow = [];
        for (let month = monthNumber(firstMonth); month <= monthNumber(lastMonth); month++) {
            const label = monthLabel(month);
            cashFlow.push(cashByMonth.get(label) ?? { month: label, ...emptyFinancials });
        }

        const data = {
            overview: {
                totalCredit: totals.totalCredit,
                totalDebit: totals.totalDebit,
                netMovement: totals.netMovement,
                totalTransactions: totals.totalTransactions,
                totalBanks: banks.length,
                activeBanks: banks.filter((bank) => bank.isActive).length,
            },
            reconciliation: {
                matchedTransactions: totals.matchedTransactions ?? 0,
                unmatchedTransactions: totals.unmatchedTransactions ?? 0,
                lockedTransactions: totals.lockedTransactions ?? 0,
                unlockedTransactions: totals.unlockedTransactions ?? 0,
            },
            bankSummary: banks.filter((bank) => !bankId || bank._id.toString() === bankId.toLowerCase()).map((bank) => ({
                bankId: bank._id,
                name: bank.name,
                isActive: bank.isActive,
                ...emptyFinancials,
                matchedTransactions: 0,
                unmatchedTransactions: 0,
                ...bankStats.get(bank._id.toString()),
            })),
            cashFlow,
            recentTransactions: result?.recentTransactions ?? [],
        };

        return ApiResponse(res, HTTP_STATUS.OK, "Dashboard summary fetched successfully", data);
    } catch (error) {
        next(error);
    }
};
