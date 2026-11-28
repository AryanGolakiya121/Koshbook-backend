
import mongoose from "mongoose";

const bankSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100,
        },

        nameKey: {
            type: String,
            unique: true,
            select: false,
            default: null
        },

        isActive: {
            type: Boolean,
            default: true,
        },
        isDeleted: {
            type: Boolean,
            default: false
        },
        description: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true,
    }
);

const Bank = mongoose.model("Bank", bankSchema);

export default Bank;