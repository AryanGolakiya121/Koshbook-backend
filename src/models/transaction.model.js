
import mongoose from "mongoose";
import { TransactionType } from "../utils/enum.js";

const transactionSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
      default: Date.now
    },

    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    type: {
      type: String,
      enum: Object.values(TransactionType),
      required: true,
    },

    party: {
      type: String,
      required: true,
      trim: true,
    },

    firm: {
      type: String,
      default: null,
      trim: true,
    },

    bankId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bank",
      required: true,
    },

    isMatched: {
      type: Boolean,
      default: false,
    },

    isLocked: {
      type: Boolean,
      default: false,
    },
    isDeleted: {
      type: Boolean,
      default: false
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  { timestamps: true }
);

transactionSchema.index({ date: -1, _id: -1 });
transactionSchema.index({ bankId: 1, date: -1 });

const Transaction = mongoose.model("Transaction", transactionSchema);
export default Transaction;